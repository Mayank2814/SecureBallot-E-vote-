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

test('Milestone 6 Voter Dashboard & Election Discovery Scenarios', async (t) => {
  const voter1Email = `m6.voter1.${Date.now()}@example.com`;
  const voter2Email = `m6.voter2.${Date.now()}@example.com`;
  const password = 'VoterPassword123';

  const reg1 = await request('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Voter One',
      email: voter1Email,
      password,
      confirmPassword: password,
    },
  });
  const reg2 = await request('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Voter Two',
      email: voter2Email,
      password,
      confirmPassword: password,
    },
  });
  assert.equal(reg1.status, 201);
  assert.equal(reg2.status, 201);
  const voter1Id = new mongoose.Types.ObjectId(reg1.data.user.id);
  const voter2Id = new mongoose.Types.ObjectId(reg2.data.user.id);
  createdUserIds.push(voter1Id, voter2Id);

  const login1 = await request('/auth/login', {
    method: 'POST',
    body: { email: voter1Email, password },
  });
  const login2 = await request('/auth/login', {
    method: 'POST',
    body: { email: voter2Email, password },
  });
  const voter1Cookie = login1.cookie;
  const voter2Cookie = login2.cookie;

  const adminLogin = await request('/auth/login', {
    method: 'POST',
    body: {
      email: process.env.SEED_ADMIN_EMAIL,
      password: process.env.SEED_ADMIN_PASSWORD,
    },
  });
  const adminCookie = adminLogin.cookie;
  const adminId = new mongoose.Types.ObjectId(adminLogin.data.user.id);

  // Create 3 elections: 1 active (eligible for voter1), 1 scheduled (eligible for voter1), 1 active (eligible ONLY for voter2)
  const now = Date.now();
  const [elecActive, elecScheduled, elecOther] = await Election.insertMany([
    {
      title: 'M6 Alpha Active Election',
      description: 'Active election for voter1',
      startDate: new Date(now + 3600 * 1000),
      endDate: new Date(now + 86400 * 1000),
      status: 'active',
      createdBy: adminId,
    },
    {
      title: 'M6 Beta Upcoming Election',
      description: 'Scheduled election for voter1',
      startDate: new Date(now + 7200 * 1000),
      endDate: new Date(now + 172800 * 1000),
      status: 'scheduled',
      createdBy: adminId,
    },
    {
      title: 'M6 Gamma Ineligible Election',
      description: 'Only for voter2',
      startDate: new Date(now + 3600 * 1000),
      endDate: new Date(now + 86400 * 1000),
      status: 'active',
      createdBy: adminId,
    },
  ]);
  createdElectionIds.push(elecActive._id, elecScheduled._id, elecOther._id);

  await Candidate.insertMany([
    {
      electionId: elecActive._id,
      name: 'Candidate Priya',
      partyOrAffiliation: 'CSE',
      description: 'Candidate 1 bio',
    },
    {
      electionId: elecActive._id,
      name: 'Candidate Rohan',
      partyOrAffiliation: 'Independent',
      description: 'Candidate 2 bio',
    },
  ]);

  await VoterEligibility.insertMany([
    { electionId: elecActive._id, voterId: voter1Id, eligibilityStatus: 'eligible' },
    { electionId: elecScheduled._id, voterId: voter1Id, eligibilityStatus: 'eligible' },
    { electionId: elecOther._id, voterId: voter2Id, eligibilityStatus: 'eligible' },
  ]);

  await VoterParticipation.insertMany([
    { electionId: elecActive._id, voterId: voter1Id, hasVoted: true, submittedAt: new Date() },
    { electionId: elecOther._id, voterId: voter2Id, hasVoted: true, submittedAt: new Date() },
  ]);

  await t.test('3. Unauthenticated users cannot access voter APIs (401)', async () => {
    const res = await request('/voter/dashboard');
    assert.equal(res.status, 401);
  });

  await t.test('2. Admin cannot access voter-only routes (403)', async () => {
    const res = await request('/voter/dashboard', { cookie: adminCookie });
    assert.equal(res.status, 403);
  });

  await t.test('1 & 12. Voter dashboard returns safe profile and accurate MongoDB stats', async () => {
    const res = await request('/voter/dashboard', { cookie: voter1Cookie });
    assert.equal(res.status, 200);
    assert.equal(res.data.data.profile.email, voter1Email);
    assert.equal(res.data.data.profile.passwordHash, undefined);
    assert.equal(res.data.data.stats.eligibleElections, 2);
    assert.equal(res.data.data.stats.activeElections, 1);
    assert.equal(res.data.data.stats.upcomingElections, 1);
    assert.equal(res.data.data.stats.completedElections, 0);
    assert.equal(res.data.data.stats.participatedElections, 1);
  });

  await t.test('4, 5, 6 & 13. Voter sees only eligible elections with search, filter, and pagination', async () => {
    const allRes = await request('/voter/elections?limit=1&page=1', { cookie: voter1Cookie });
    assert.equal(allRes.status, 200);
    assert.equal(allRes.data.pagination.total, 2);
    assert.equal(allRes.data.pagination.totalPages, 2);
    assert.equal(allRes.data.elections.length, 1);

    const searchRes = await request('/voter/elections?search=Beta', { cookie: voter1Cookie });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.data.elections.length, 1);
    assert.equal(searchRes.data.elections[0].title, 'M6 Beta Upcoming Election');

    const filterRes = await request('/voter/elections?status=active', { cookie: voter1Cookie });
    assert.equal(filterRes.status, 200);
    assert.equal(filterRes.data.elections.length, 1);
    assert.equal(filterRes.data.elections[0]._id, elecActive._id.toString());
  });

  await t.test('7, 9, 10 & 11. Election details show candidates and own participation without exposing selections or other voters', async () => {
    const res = await request(`/voter/elections/${elecActive._id}`, { cookie: voter1Cookie });
    assert.equal(res.status, 200);
    assert.equal(res.data.candidates.length, 2);
    assert.equal(res.data.candidates[0].name, 'Candidate Priya');
    assert.equal(res.data.participation.hasVoted, true);
    assert.equal(res.data.participation.candidateId, undefined);
    assert.equal(res.data.ballots, undefined);
  });

  await t.test('8 & 10. Ineligible voter cannot access another election details (403)', async () => {
    const res = await request(`/voter/elections/${elecOther._id}`, { cookie: voter1Cookie });
    assert.equal(res.status, 403);

    // Voter2 CAN access elecOther, and cannot see voter1's participation
    const res2 = await request(`/voter/elections/${elecOther._id}`, { cookie: voter2Cookie });
    assert.equal(res2.status, 200);
    assert.equal(res2.data.participation.hasVoted, true);
  });
});

