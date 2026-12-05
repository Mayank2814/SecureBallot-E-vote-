require('dotenv').config();

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const app = require('../src/app');
const User = require('../src/models/User');
const Election = require('../src/models/Election');
const Candidate = require('../src/models/Candidate');
const AuditLog = require('../src/models/AuditLog');

let server;
let baseUrl;
const createdElectionIds = [];
const createdUserIds = [];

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
  if (createdElectionIds.length > 0) {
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
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.close();
});

test('Milestone 5 Admin Dashboard & Election Management Scenarios', async (t) => {
  const voterEmail = `m5.voter.${Date.now()}@example.com`;
  const voterPassword = 'VoterPassword123';

  const regRes = await request('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Milestone5 Voter',
      email: voterEmail,
      password: voterPassword,
      confirmPassword: voterPassword,
    },
  });
  assert.equal(regRes.status, 201);
  createdUserIds.push(new mongoose.Types.ObjectId(regRes.data.user.id));

  const voterLogin = await request('/auth/login', {
    method: 'POST',
    body: { email: voterEmail, password: voterPassword },
  });
  const voterCookie = voterLogin.cookie;

  const adminLogin = await request('/auth/login', {
    method: 'POST',
    body: {
      email: process.env.SEED_ADMIN_EMAIL,
      password: process.env.SEED_ADMIN_PASSWORD,
    },
  });
  assert.equal(adminLogin.status, 200);
  const adminCookie = adminLogin.cookie;

  const futureStart = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const futureEnd = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  let electionId = '';
  let candidateId = '';

  await t.test('3. Unauthenticated users cannot access admin APIs (401)', async () => {
    const res = await request('/admin/dashboard');
    assert.equal(res.status, 401);
  });

  await t.test('2. Voter cannot create an election (403)', async () => {
    const res = await request('/elections', {
      method: 'POST',
      cookie: voterCookie,
      body: {
        title: 'Unauthorized Poll',
        description: 'Should fail',
        startDate: futureStart,
        endDate: futureEnd,
      },
    });
    assert.equal(res.status, 403);
  });

  await t.test('7. Invalid election dates are rejected (400)', async () => {
    const res = await request('/elections', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        title: 'Bad Dates Election',
        description: 'End before start',
        startDate: futureEnd,
        endDate: futureStart,
      },
    });
    assert.equal(res.status, 400);
  });

  await t.test('1. Admin can create an election (draft)', async () => {
    const res = await request('/elections', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        title: 'M5 Test Student Council Election',
        description: 'Academic test election',
        startDate: futureStart,
        endDate: futureEnd,
        status: 'active', // Should be ignored; always starts as draft
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.election.status, 'draft');
    electionId = res.data.election._id;
    createdElectionIds.push(new mongoose.Types.ObjectId(electionId));
  });

  await t.test('4 & 5. Admin can view election lists with search and status filters', async () => {
    const res = await request('/elections?search=M5%20Test&status=draft', {
      cookie: adminCookie,
    });
    assert.equal(res.status, 200);
    assert.ok(res.data.elections.some((e) => e._id === electionId));

    const emptyRes = await request('/elections?status=completed&search=M5%20Test', {
      cookie: adminCookie,
    });
    assert.equal(emptyRes.status, 200);
    assert.equal(emptyRes.data.elections.length, 0);
  });

  await t.test('6. Admin can edit a draft election', async () => {
    const res = await request(`/elections/${electionId}`, {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        title: 'M5 Test Student Council Updated',
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.election.title, 'M5 Test Student Council Updated');
    assert.equal(res.data.election.status, 'draft');
  });

  await t.test('11. Voter cannot add candidates (403)', async () => {
    const res = await request(`/elections/${electionId}/candidates`, {
      method: 'POST',
      cookie: voterCookie,
      body: { name: 'Blocked Candidate' },
    });
    assert.equal(res.status, 403);
  });

  await t.test('10 & 12. Admin can add candidates and duplicate names are rejected', async () => {
    const res = await request(`/elections/${electionId}/candidates`, {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: 'Aarav Verma',
        partyOrAffiliation: 'CSE Dept',
        description: 'Test candidate',
      },
    });
    assert.equal(res.status, 201);
    candidateId = res.data.candidate._id;

    const dupRes = await request(`/elections/${electionId}/candidates`, {
      method: 'POST',
      cookie: adminCookie,
      body: { name: 'aarav verma' },
    });
    assert.equal(dupRes.status, 409);
  });

  await t.test('9. Invalid status transitions are rejected', async () => {
    const res = await request(`/elections/${electionId}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'completed' }, // draft -> completed is invalid
    });
    assert.equal(res.status, 400);
  });

  await t.test('8. Valid election status transitions work (draft -> scheduled -> active)', async () => {
    const schedRes = await request(`/elections/${electionId}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'scheduled' },
    });
    assert.equal(schedRes.status, 200);
    assert.equal(schedRes.data.election.status, 'scheduled');

    const activeRes = await request(`/elections/${electionId}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'active' },
    });
    assert.equal(activeRes.status, 200);
    assert.equal(activeRes.data.election.status, 'active');
  });

  await t.test('13. Candidate modification is blocked after voting begins (active)', async () => {
    const addRes = await request(`/elections/${electionId}/candidates`, {
      method: 'POST',
      cookie: adminCookie,
      body: { name: 'Late Candidate' },
    });
    assert.equal(addRes.status, 400);

    const updRes = await request(`/candidates/${candidateId}`, {
      method: 'PUT',
      cookie: adminCookie,
      body: { name: 'Edited After Active' },
    });
    assert.equal(updRes.status, 400);

    const delRes = await request(`/candidates/${candidateId}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(delRes.status, 400);
  });

  await t.test('14. Dashboard statistics match database records', async () => {
    const [dbTotal, dbActive, dbCandidates, dashRes] = await Promise.all([
      Election.countDocuments(),
      Election.countDocuments({ status: 'active' }),
      Candidate.countDocuments(),
      request('/admin/dashboard', { cookie: adminCookie }),
    ]);

    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.data.data.totalElections, dbTotal);
    assert.equal(dashRes.data.data.activeElections, dbActive);
    assert.equal(dashRes.data.data.totalCandidates, dbCandidates);

    // Complete the test election to also verify active -> completed
    const compRes = await request(`/elections/${electionId}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'completed' },
    });
    assert.equal(compRes.status, 200);
    assert.equal(compRes.data.election.status, 'completed');
  });
});

