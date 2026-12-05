require('dotenv').config();

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const app = require('../src/app');
const User = require('../src/models/User');
const Election = require('../src/models/Election');
const Candidate = require('../src/models/Candidate');
const VoterEligibility = require('../src/models/VoterEligibility');
const VoterParticipation = require('../src/models/VoterParticipation');
const Ballot = require('../src/models/Ballot');
const ElectionCounter = require('../src/models/ElectionCounter');
const AuditLog = require('../src/models/AuditLog');
const { sanitizeDetails } = require('../src/services/auditService');

const CPP_VERIFIER_EXE = path.resolve(
  __dirname,
  '../../cpp-integrity/build/ballot-verifier.exe'
);

let server;
let baseUrl;
const createdElectionIds = [];
const createdUserIds = [];
const tempFiles = [];

function extractCookie(setCookieHeader) {
  if (!setCookieHeader) return '';
  const raw = Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader;
  return raw.split(';')[0];
}

async function rawRequest(reqPath, { method = 'GET', rawBody, headers = {}, cookie } = {}) {
  const finalHeaders = {
    'Content-Type': 'application/json',
    Connection: 'close',
    ...headers,
  };
  if (cookie) finalHeaders.Cookie = cookie;

  const res = await fetch(`${baseUrl}${reqPath}`, {
    method,
    headers: finalHeaders,
    body: rawBody,
  });

  const data = await res.json();
  return {
    status: res.status,
    data,
    cookie: extractCookie(res.headers.get('set-cookie')),
  };
}

function request(reqPath, { method = 'GET', body, cookie } = {}) {
  return rawRequest(reqPath, {
    method,
    rawBody: body ? JSON.stringify(body) : undefined,
    cookie,
  });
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
  for (const f of tempFiles) {
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
  if (createdElectionIds.length > 0) {
    await Ballot.deleteMany({ electionId: { $in: createdElectionIds } });
    await ElectionCounter.deleteMany({ electionId: { $in: createdElectionIds } });
    await VoterParticipation.deleteMany({ electionId: { $in: createdElectionIds } });
    await VoterEligibility.deleteMany({ electionId: { $in: createdElectionIds } });
    await Candidate.deleteMany({ electionId: { $in: createdElectionIds } });
    await Election.deleteMany({ _id: { $in: createdElectionIds } });
    await AuditLog.deleteMany({ entityId: { $in: createdElectionIds } });
  }
  if (createdUserIds.length > 0) {
    await AuditLog.deleteMany({
      $or: [{ actorId: { $in: createdUserIds } }, { entityId: { $in: createdUserIds } }],
    });
    await User.deleteMany({ _id: { $in: createdUserIds } });
  }
  await AuditLog.deleteMany({ action: 'USER_LOGIN_FAILED', actorId: null });
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.close();
});

test('Milestone 9 Security Hardening & Audit Logging Scenarios', async (t) => {
  const password = 'SecPassword123';
  const v1Email = `m9.v1.${Date.now()}@example.com`;
  const v2Email = `m9.v2.${Date.now()}@example.com`;

  const [r1, r2] = await Promise.all([
    request('/auth/register', {
      method: 'POST',
      body: { fullName: 'M9 Voter 1', email: v1Email, password, confirmPassword: password },
    }),
    request('/auth/register', {
      method: 'POST',
      body: { fullName: 'M9 Voter 2', email: v2Email, password, confirmPassword: password },
    }),
  ]);
  const v1Id = new mongoose.Types.ObjectId(r1.data.user.id);
  const v2Id = new mongoose.Types.ObjectId(r2.data.user.id);
  createdUserIds.push(v1Id, v2Id);

  const [l1, l2, lAdmin] = await Promise.all([
    request('/auth/login', { method: 'POST', body: { email: v1Email, password } }),
    request('/auth/login', { method: 'POST', body: { email: v2Email, password } }),
    request('/auth/login', {
      method: 'POST',
      body: {
        email: process.env.SEED_ADMIN_EMAIL,
        password: process.env.SEED_ADMIN_PASSWORD,
      },
    }),
  ]);

  const v1Cookie = l1.cookie;
  const v2Cookie = l2.cookie;
  const adminCookie = lAdmin.cookie;
  const adminId = new mongoose.Types.ObjectId(lAdmin.data.user.id);

  const now = Date.now();
  const [elecActive, elecClosed] = await Election.insertMany([
    {
      title: 'M9 Active Election',
      description: 'Security test election',
      startDate: new Date(now - 3600 * 1000),
      endDate: new Date(now + 86400 * 1000),
      status: 'active',
      createdBy: adminId,
    },
    {
      title: 'M9 Closed Election',
      description: 'Outside voting window',
      startDate: new Date(now - 86400 * 1000),
      endDate: new Date(now - 3600 * 1000),
      status: 'active',
      createdBy: adminId,
    },
  ]);
  createdElectionIds.push(elecActive._id, elecClosed._id);

  const [cand1, candOther] = await Candidate.insertMany([
    { electionId: elecActive._id, name: 'M9 Candidate 1', partyOrAffiliation: 'A' },
    { electionId: elecClosed._id, name: 'M9 Other Candidate', partyOrAffiliation: 'B' },
  ]);

  await VoterEligibility.insertMany([
    { electionId: elecActive._id, voterId: v1Id, eligibilityStatus: 'eligible' },
    { electionId: elecActive._id, voterId: v2Id, eligibilityStatus: 'eligible' },
    { electionId: elecClosed._id, voterId: v1Id, eligibilityStatus: 'eligible' },
  ]);

  await t.test('1-3. Role-based & unauthenticated access controls', async () => {
    assert.equal((await request('/admin/dashboard')).status, 401);
    assert.equal((await request('/voter/dashboard')).status, 401);
    assert.equal((await request('/admin/dashboard', { cookie: v1Cookie })).status, 403);
    assert.equal((await request('/voter/dashboard', { cookie: adminCookie })).status, 403);
  });

  await t.test('4 & 5. Invalid and expired JWTs are rejected', async () => {
    assert.equal((await request('/auth/me', { cookie: 'sb_token=bad.jwt.value' })).status, 401);
    const expired = jwt.sign({ sub: v1Id.toString(), role: 'voter' }, process.env.JWT_SECRET, {
      expiresIn: -5,
    });
    assert.equal((await request('/auth/me', { cookie: `sb_token=${expired}` })).status, 401);
  });

  await t.test('7. Invalid JSON and oversized payloads return safe errors without stack traces', async () => {
    const badJson = await rawRequest('/auth/login', {
      method: 'POST',
      rawBody: '{"email": "a@b.com",',
    });
    assert.equal(badJson.status, 400);
    assert.equal(badJson.data.stack, undefined);

    const tooLarge = await rawRequest('/auth/login', {
      method: 'POST',
      rawBody: JSON.stringify({ email: 'a@b.com', password: 'x'.repeat(25000) }),
    });
    assert.equal(tooLarge.status, 413);
    assert.equal(tooLarge.data.stack, undefined);
  });

  await t.test('8. NoSQL injection payloads in body and query are blocked', async () => {
    const bodyInject = await request('/auth/login', {
      method: 'POST',
      body: { email: { $ne: null }, password: { $gt: '' } },
    });
    assert.equal(bodyInject.status, 400);

    const queryInject = await request('/elections?status[$ne]=draft', {
      cookie: adminCookie,
    });
    assert.equal(queryInject.status, 400);
  });

  await t.test('9-14. Voting security, privacy, and C++ hash-chain verification', async () => {
    // 11. Outside election window
    const closedRes = await request('/votes/submit', {
      method: 'POST',
      cookie: v1Cookie,
      body: { electionId: elecClosed._id, candidateId: candOther._id },
    });
    assert.equal(closedRes.status, 400);

    // 12. Candidate belonging to another election
    const wrongCandRes = await request('/votes/submit', {
      method: 'POST',
      cookie: v1Cookie,
      body: { electionId: elecActive._id, candidateId: candOther._id },
    });
    assert.equal(wrongCandRes.status, 400);

    // 9. Valid vote + duplicate rejection
    const vote1 = await request('/votes/submit', {
      method: 'POST',
      cookie: v1Cookie,
      body: { electionId: elecActive._id, candidateId: cand1._id },
    });
    assert.equal(vote1.status, 201);

    const dup = await request('/votes/submit', {
      method: 'POST',
      cookie: v1Cookie,
      body: { electionId: elecActive._id, candidateId: cand1._id },
    });
    assert.equal(dup.status, 409);

    // 10. Concurrent voting by v2
    const [c1, c2] = await Promise.all([
      request('/votes/submit', {
        method: 'POST',
        cookie: v2Cookie,
        body: { electionId: elecActive._id, candidateId: cand1._id },
      }),
      request('/votes/submit', {
        method: 'POST',
        cookie: v2Cookie,
        body: { electionId: elecActive._id, candidateId: cand1._id },
      }),
    ]);
    assert.deepEqual([c1.status, c2.status].sort((a, b) => a - b), [201, 409]);

    // 13. Privacy separation
    const ballots = await Ballot.find({ electionId: elecActive._id }).lean();
    assert.equal(ballots.length, 2);
    for (const b of ballots) {
      assert.equal(b.voterId, undefined);
      assert.equal(b.email, undefined);
    }

    // 14. C++ verifier passes on exported chain
    const exp = (
      await request(`/elections/${elecActive._id}/export-ballots`, { cookie: adminCookie })
    ).data;
    const tmpFile = path.join(os.tmpdir(), `sb_m9_${Date.now()}.json`);
    fs.writeFileSync(tmpFile, JSON.stringify(exp), 'utf8');
    tempFiles.push(tmpFile);
    const cliOut = execFileSync(CPP_VERIFIER_EXE, [tmpFile], { encoding: 'utf8' });
    assert.match(cliOut, /Status: VALID/);
  });

  await t.test('15. Audit logs record key events and scrub sensitive fields', async () => {
    const scrubbed = sanitizeDetails({
      password: 'secret',
      token: 'jwt-val',
      candidateId: 'cand-1',
      electionId: 'elec-1',
    });
    assert.equal(scrubbed.password, undefined);
    assert.equal(scrubbed.token, undefined);
    assert.equal(scrubbed.candidateId, undefined);
    assert.equal(scrubbed.electionId, 'elec-1');

    const voteLogs = await AuditLog.find({
      action: 'VOTE_SUBMITTED',
      entityId: elecActive._id,
    }).lean();
    assert.equal(voteLogs.length, 2);
    for (const log of voteLogs) {
      assert.equal(log.eventType, 'voting');
      assert.equal(log.status, 'success');
      assert.ok(log.createdAt);
      assert.equal(log.details?.candidateId, undefined);
      assert.equal(log.details?.password, undefined);
    }
  });

  await t.test('6. Repeated failed login attempts trigger rate limiting (429)', async () => {
    let hit429 = false;
    for (let i = 0; i < 12; i += 1) {
      const res = await request('/auth/login', {
        method: 'POST',
        body: { email: v1Email, password: 'WrongPassword123' },
      });
      if (res.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true);
  });
});

