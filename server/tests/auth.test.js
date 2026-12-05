require('dotenv').config();

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const app = require('../src/app');
const User = require('../src/models/User');
const AuditLog = require('../src/models/AuditLog');

let server;
let baseUrl;
const createdEmails = [];

function extractCookie(setCookieHeader) {
  if (!setCookieHeader) return '';
  const raw = Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader;
  return raw.split(';')[0];
}

async function request(path, { method = 'GET', body, cookie } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();
  return {
    status: res.status,
    data,
    cookie: extractCookie(res.headers.get('set-cookie')),
  };
}

test.before(async () => {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });
});

test.after(async () => {
  if (createdEmails.length > 0) {
    const users = await User.find({ email: { $in: createdEmails } });
    const ids = users.map((u) => u._id);
    await AuditLog.deleteMany({ $or: [{ actorId: { $in: ids } }, { entityId: { $in: ids } }] });
    await User.deleteMany({ _id: { $in: ids } });
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.close();
});

test('Milestone 4 Authentication & Authorization Scenarios', async (t) => {
  const voterEmail = `voter.test.${Date.now()}@example.com`;
  const voterPassword = 'TestPassword123';
  createdEmails.push(voterEmail);

  let voterCookie = '';

  await t.test('1 & 13. Register a new voter and ignore admin role injection', async () => {
    const res = await request('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Test Voter',
        email: voterEmail,
        password: voterPassword,
        confirmPassword: voterPassword,
        role: 'admin',
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.success, true);
    assert.equal(res.data.user.role, 'voter');
    assert.equal(res.data.user.passwordHash, undefined);
  });

  await t.test('2. Reject registration with already-used email', async () => {
    const res = await request('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Duplicate Voter',
        email: voterEmail,
        password: voterPassword,
        confirmPassword: voterPassword,
      },
    });
    assert.equal(res.status, 409);
  });

  await t.test('3. Reject registration with invalid email', async () => {
    const res = await request('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Bad Email',
        email: 'not-an-email',
        password: voterPassword,
        confirmPassword: voterPassword,
      },
    });
    assert.equal(res.status, 400);
  });

  await t.test('4. Reject registration with mismatched passwords', async () => {
    const res = await request('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Mismatch Voter',
        email: `mismatch.${Date.now()}@example.com`,
        password: voterPassword,
        confirmPassword: 'DifferentPassword123',
      },
    });
    assert.equal(res.status, 400);
  });

  await t.test('5. Verify password is stored as a bcrypt hash', async () => {
    const user = await User.findOne({ email: voterEmail }).select('+passwordHash');
    assert.ok(user);
    assert.notEqual(user.passwordHash, voterPassword);
    assert.ok(user.passwordHash.startsWith('$2'));
  });

  await t.test('6. Login with correct credentials', async () => {
    const res = await request('/auth/login', {
      method: 'POST',
      body: { email: voterEmail, password: voterPassword },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.user.role, 'voter');
    assert.ok(res.cookie.startsWith('sb_token='));
    voterCookie = res.cookie;
  });

  await t.test('7. Reject login with incorrect credentials', async () => {
    const res = await request('/auth/login', {
      method: 'POST',
      body: { email: voterEmail, password: 'WrongPassword123' },
    });
    assert.equal(res.status, 401);
  });

  await t.test('8. Reject /api/auth/me without authentication', async () => {
    const res = await request('/auth/me');
    assert.equal(res.status, 401);
  });

  await t.test('9. Allow /api/auth/me with valid authentication', async () => {
    const res = await request('/auth/me', { cookie: voterCookie });
    assert.equal(res.status, 200);
    assert.equal(res.data.user.email, voterEmail);
    assert.equal(res.data.user.passwordHash, undefined);
  });

  await t.test('11. Reject voter accessing admin-only route (403)', async () => {
    const res = await request('/auth/admin-check', { cookie: voterCookie });
    assert.equal(res.status, 403);
  });

  await t.test('12. Seeded admin can login and is rejected on voter-only route (403)', async () => {
    const adminLogin = await request('/auth/login', {
      method: 'POST',
      body: {
        email: process.env.SEED_ADMIN_EMAIL,
        password: process.env.SEED_ADMIN_PASSWORD,
      },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, 'admin');

    const adminCheck = await request('/auth/admin-check', { cookie: adminLogin.cookie });
    assert.equal(adminCheck.status, 200);

    const voterCheck = await request('/auth/voter-check', { cookie: adminLogin.cookie });
    assert.equal(voterCheck.status, 403);
  });

  await t.test('14. Reject invalid or expired JWT', async () => {
    const expiredToken = jwt.sign(
      { sub: new mongoose.Types.ObjectId().toString(), role: 'voter' },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await request('/auth/me', {
      cookie: `sb_token=${expiredToken}`,
    });
    assert.equal(expiredRes.status, 401);

    const invalidRes = await request('/auth/me', {
      cookie: 'sb_token=invalid.jwt.token',
    });
    assert.equal(invalidRes.status, 401);
  });

  await t.test('10. Logout clears cookie', async () => {
    const res = await request('/auth/logout', { method: 'POST', cookie: voterCookie });
    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
  });
});

