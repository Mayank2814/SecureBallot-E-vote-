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
const IntegrityCheckpoint = require('../src/models/IntegrityCheckpoint');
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
    await IntegrityCheckpoint.deleteMany({ electionId: { $in: createdElectionIds } });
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

test('Milestone 12 Election Results Dashboard & Integrity Finalization Scenarios', async (t) => {
  const password = 'ResultsPassword123';
  const v1Email = `m12.v1.${Date.now()}@example.com`;
  const v2Email = `m12.v2.${Date.now()}@example.com`;
  const v3Email = `m12.v3.${Date.now()}@example.com`;

  const [r1, r2, r3] = await Promise.all(
    [v1Email, v2Email, v3Email].map((email, idx) =>
      request('/auth/register', {
        method: 'POST',
        body: { fullName: `M12 Voter ${idx + 1}`, email, password, confirmPassword: password },
      })
    )
  );
  const v1Id = new mongoose.Types.ObjectId(r1.data.user.id);
  const v2Id = new mongoose.Types.ObjectId(r2.data.user.id);
  const v3Id = new mongoose.Types.ObjectId(r3.data.user.id);
  createdUserIds.push(v1Id, v2Id, v3Id);

  const [l1, l2, l3, lAdmin] = await Promise.all([
    request('/auth/login', { method: 'POST', body: { email: v1Email, password } }),
    request('/auth/login', { method: 'POST', body: { email: v2Email, password } }),
    request('/auth/login', { method: 'POST', body: { email: v3Email, password } }),
    request('/auth/login', {
      method: 'POST',
      body: {
        email: process.env.SEED_ADMIN_EMAIL,
        password: process.env.SEED_ADMIN_PASSWORD,
      },
    }),
  ]);

  const adminCookie = lAdmin.cookie;
  const adminId = new mongoose.Types.ObjectId(lAdmin.data.user.id);

  const now = Date.now();
  const [elecMain, elecTie, elecTampered] = await Election.insertMany([
    {
      title: 'M12 Main Election',
      description: 'Winner test',
      startDate: new Date(now - 3600 * 1000),
      endDate: new Date(now + 86400 * 1000),
      status: 'active',
      createdBy: adminId,
    },
    {
      title: 'M12 Tie Election',
      description: 'Tie test',
      startDate: new Date(now - 3600 * 1000),
      endDate: new Date(now + 86400 * 1000),
      status: 'active',
      createdBy: adminId,
    },
    {
      title: 'M12 Tampered Election',
      description: 'Tamper block test',
      startDate: new Date(now - 3600 * 1000),
      endDate: new Date(now + 86400 * 1000),
      status: 'active',
      createdBy: adminId,
    },
  ]);
  createdElectionIds.push(elecMain._id, elecTie._id, elecTampered._id);

  const [cMain1, cMain2, cTie1, cTie2, cTamp1] = await Candidate.insertMany([
    { electionId: elecMain._id, name: 'Main Winner', partyOrAffiliation: 'A' },
    { electionId: elecMain._id, name: 'Main RunnerUp', partyOrAffiliation: 'B' },
    { electionId: elecTie._id, name: 'Tie Candidate 1', partyOrAffiliation: 'X' },
    { electionId: elecTie._id, name: 'Tie Candidate 2', partyOrAffiliation: 'Y' },
    { electionId: elecTampered._id, name: 'Tampered Candidate', partyOrAffiliation: 'Z' },
  ]);

  await VoterEligibility.insertMany([
    { electionId: elecMain._id, voterId: v1Id, eligibilityStatus: 'eligible' },
    { electionId: elecMain._id, voterId: v2Id, eligibilityStatus: 'eligible' },
    { electionId: elecMain._id, voterId: v3Id, eligibilityStatus: 'eligible' },
    { electionId: elecTie._id, voterId: v1Id, eligibilityStatus: 'eligible' },
    { electionId: elecTie._id, voterId: v2Id, eligibilityStatus: 'eligible' },
    { electionId: elecTampered._id, voterId: v1Id, eligibilityStatus: 'eligible' },
  ]);

  // Cast votes in elecMain (2 for cMain1, 1 for cMain2)
  assert.equal(
    (
      await request('/votes/submit', {
        method: 'POST',
        cookie: l1.cookie,
        body: { electionId: elecMain._id, candidateId: cMain1._id },
      })
    ).status,
    201
  );
  assert.equal(
    (
      await request('/votes/submit', {
        method: 'POST',
        cookie: l2.cookie,
        body: { electionId: elecMain._id, candidateId: cMain1._id },
      })
    ).status,
    201
  );
  assert.equal(
    (
      await request('/votes/submit', {
        method: 'POST',
        cookie: l3.cookie,
        body: { electionId: elecMain._id, candidateId: cMain2._id },
      })
    ).status,
    201
  );

  // Cast tie votes in elecTie (1 for cTie1, 1 for cTie2)
  assert.equal(
    (
      await request('/votes/submit', {
        method: 'POST',
        cookie: l1.cookie,
        body: { electionId: elecTie._id, candidateId: cTie1._id },
      })
    ).status,
    201
  );
  assert.equal(
    (
      await request('/votes/submit', {
        method: 'POST',
        cookie: l2.cookie,
        body: { electionId: elecTie._id, candidateId: cTie2._id },
      })
    ).status,
    201
  );

  // Cast 1 vote in elecTampered, then tamper recordHash directly in DB
  assert.equal(
    (
      await request('/votes/submit', {
        method: 'POST',
        cookie: l1.cookie,
        body: { electionId: elecTampered._id, candidateId: cTamp1._id },
      })
    ).status,
    201
  );

  await t.test('Unauthenticated users cannot access results (401)', async () => {
    assert.equal((await request('/results/summary')).status, 401);
    assert.equal((await request(`/results/${elecMain._id}`)).status, 401);
  });

  await t.test('Active elections do not reveal provisional vote counts', async () => {
    const res = await request(`/results/${elecMain._id}`, { cookie: l1.cookie });
    assert.equal(res.status, 200);
    assert.equal(res.data.published, false);
    assert.equal(res.data.totalVotes, null);
    assert.equal(res.data.candidates.length, 0);

    // Cannot finalize while active
    const finRes = await request(`/elections/${elecMain._id}/finalize-results`, {
      method: 'POST',
      cookie: adminCookie,
    });
    assert.equal(finRes.status, 400);
  });

  await t.test('Voter cannot finalize results (403)', async () => {
    const res = await request(`/elections/${elecMain._id}/finalize-results`, {
      method: 'POST',
      cookie: l1.cookie,
    });
    assert.equal(res.status, 403);
  });

  await t.test('Admin finalizes valid completed elections and both Admin & Voter see accurate counts', async () => {
    await request(`/elections/${elecMain._id}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'completed' },
    });

    const finRes = await request(`/elections/${elecMain._id}/finalize-results`, {
      method: 'POST',
      cookie: adminCookie,
    });
    assert.equal(finRes.status, 200);
    assert.equal(finRes.data.election.resultsPublished, true);

    const [adminView, voterView] = await Promise.all([
      request(`/results/${elecMain._id}`, { cookie: adminCookie }),
      request(`/results/${elecMain._id}`, { cookie: l1.cookie }),
    ]);

    for (const view of [adminView, voterView]) {
      assert.equal(view.status, 200);
      assert.equal(view.data.published, true);
      assert.equal(view.data.totalVotes, 3);
      assert.equal(view.data.isTie, false);
      assert.equal(view.data.winners[0].name, 'Main Winner');
      assert.equal(view.data.winners[0].votes, 2);
      assert.equal(view.data.winners[0].percentage, 66.7);
      assert.equal(view.data.ballots, undefined);
      for (const c of view.data.candidates) {
        assert.equal(c.voterId, undefined);
      }
    }
  });

  await t.test('Tied elections are handled correctly', async () => {
    await request(`/elections/${elecTie._id}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'completed' },
    });
    await request(`/elections/${elecTie._id}/finalize-results`, {
      method: 'POST',
      cookie: adminCookie,
    });

    const res = await request(`/results/${elecTie._id}`, { cookie: l1.cookie });
    assert.equal(res.status, 200);
    assert.equal(res.data.published, true);
    assert.equal(res.data.isTie, true);
    assert.equal(res.data.winners.length, 2);
    assert.equal(res.data.winners[0].percentage, 50);
  });

  await t.test('Integrity verification failure prevents results publication (409)', async () => {
    await Ballot.updateOne(
      { electionId: elecTampered._id, sequenceNumber: 1 },
      { $set: { recordHash: 'f'.repeat(64) } }
    );

    await request(`/elections/${elecTampered._id}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'completed' },
    });

    const finRes = await request(`/elections/${elecTampered._id}/finalize-results`, {
      method: 'POST',
      cookie: adminCookie,
    });
    assert.equal(finRes.status, 409);

    const viewRes = await request(`/results/${elecTampered._id}`, { cookie: l1.cookie });
    assert.equal(viewRes.data.published, false);
  });
});

