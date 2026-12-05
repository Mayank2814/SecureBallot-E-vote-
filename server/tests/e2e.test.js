require('dotenv').config();

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const app = require('../src/app');
const User = require('../src/models/User');
const Election = require('../src/models/Election');
const Candidate = require('../src/models/Candidate');
const VoterEligibility = require('../src/models/VoterEligibility');
const VoterParticipation = require('../src/models/VoterParticipation');
const Ballot = require('../src/models/Ballot');
const ElectionCounter = require('../src/models/ElectionCounter');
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

async function request(reqPath, { method = 'GET', body, cookie } = {}) {
  const headers = {
    'Content-Type': 'application/json',
    Connection: 'close',
  };
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${baseUrl}${reqPath}`, {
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
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.close();
});

test('Milestone 10 End-to-End Integration Workflow', async () => {
  const voterEmail = `m10.voter.${Date.now()}@example.com`;
  const voterPassword = 'E2ePassword123';

  // 15. Unauthenticated user cannot access protected pages/APIs
  assert.equal((await request('/admin/dashboard')).status, 401);
  assert.equal((await request('/voter/dashboard')).status, 401);

  // 1. Register a new voter
  const regRes = await request('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'M10 E2E Voter',
      email: voterEmail,
      password: voterPassword,
      confirmPassword: voterPassword,
    },
  });
  assert.equal(regRes.status, 201);
  const voterId = regRes.data.user.id;
  createdUserIds.push(new mongoose.Types.ObjectId(voterId));

  // 10. Log in as an admin
  const adminLogin = await request('/auth/login', {
    method: 'POST',
    body: {
      email: process.env.SEED_ADMIN_EMAIL,
      password: process.env.SEED_ADMIN_PASSWORD,
    },
  });
  assert.equal(adminLogin.status, 200);
  const adminCookie = adminLogin.cookie;

  // 11. Admin creates an election
  const start = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const end = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const elecRes = await request('/elections', {
    method: 'POST',
    cookie: adminCookie,
    body: {
      title: 'M10 E2E Integration Election',
      description: 'Full end-to-end flow',
      startDate: start,
      endDate: end,
    },
  });
  assert.equal(elecRes.status, 201);
  const electionId = elecRes.data.election._id;
  createdElectionIds.push(new mongoose.Types.ObjectId(electionId));

  // 12. Admin adds candidates
  const cand1Res = await request(`/elections/${electionId}/candidates`, {
    method: 'POST',
    cookie: adminCookie,
    body: { name: 'E2E Candidate 1', partyOrAffiliation: 'Alpha' },
  });
  assert.equal(cand1Res.status, 201);
  const candidateId = cand1Res.data.candidate._id;

  // 14. Admin grants voter eligibility via API
  const eligRes = await request(`/elections/${electionId}/eligibility`, {
    method: 'PUT',
    cookie: adminCookie,
    body: { voterId, eligibilityStatus: 'eligible' },
  });
  assert.equal(eligRes.status, 200);

  // 13. Admin transitions election draft -> scheduled -> active
  assert.equal(
    (
      await request(`/elections/${electionId}/status`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { status: 'scheduled' },
      })
    ).status,
    200
  );
  assert.equal(
    (
      await request(`/elections/${electionId}/status`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { status: 'active' },
      })
    ).status,
    200
  );

  // Admin dashboard reflects registered voters & elections
  const adminDash = await request('/admin/dashboard', { cookie: adminCookie });
  assert.equal(adminDash.status, 200);
  assert.ok(adminDash.data.data.totalRegisteredVoters >= 1);

  // 2 & 3. Log in as voter & verify session persistence (/auth/me)
  const voterLogin = await request('/auth/login', {
    method: 'POST',
    body: { email: voterEmail, password: voterPassword },
  });
  assert.equal(voterLogin.status, 200);
  const voterCookie = voterLogin.cookie;
  assert.equal((await request('/auth/me', { cookie: voterCookie })).status, 200);

  // 15. Voter cannot access admin endpoints
  assert.equal((await request('/admin/dashboard', { cookie: voterCookie })).status, 403);

  // 4 & 5. Voter views available elections & election details + candidates
  const listRes = await request('/voter/elections', { cookie: voterCookie });
  assert.equal(listRes.status, 200);
  assert.ok(listRes.data.elections.some((e) => e._id === electionId));

  const detailsRes = await request(`/voter/elections/${electionId}`, { cookie: voterCookie });
  assert.equal(detailsRes.status, 200);
  assert.equal(detailsRes.data.candidates.length, 1);
  assert.equal(detailsRes.data.participation.hasVoted, false);

  // 6 & 7. Voter submits vote & receives confirmation receipt
  const voteRes = await request('/votes/submit', {
    method: 'POST',
    cookie: voterCookie,
    body: { electionId, candidateId },
  });
  assert.equal(voteRes.status, 201);
  assert.ok(voteRes.data.receipt.receiptRef.startsWith('SB-'));

  // 8 & 14. Duplicate vote is rejected & dashboard reflects participation
  const dupVote = await request('/votes/submit', {
    method: 'POST',
    cookie: voterCookie,
    body: { electionId, candidateId },
  });
  assert.equal(dupVote.status, 409);

  const voterDash = await request('/voter/dashboard', { cookie: voterCookie });
  assert.equal(voterDash.status, 200);
  assert.equal(voterDash.data.data.stats.participatedElections, 1);

  // 9. Logout
  const logoutRes = await request('/auth/logout', { method: 'POST', cookie: voterCookie });
  assert.equal(logoutRes.status, 200);
});

