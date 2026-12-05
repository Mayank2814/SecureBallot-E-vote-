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
const voteService = require('../src/services/voteService');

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
  await Promise.all([
    VoterParticipation.syncIndexes(),
    Ballot.syncIndexes(),
    ElectionCounter.syncIndexes(),
  ]);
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

test('Milestone 7 Secure Voting & Atomic Ballot Submission Scenarios', async (t) => {
  const password = 'VoterPassword123';
  const v1Email = `m7.v1.${Date.now()}@example.com`;
  const v2Email = `m7.v2.${Date.now()}@example.com`;
  const v3Email = `m7.v3.${Date.now()}@example.com`;
  const ineligEmail = `m7.inelig.${Date.now()}@example.com`;

  const [r1, r2, r3, rInelig] = await Promise.all(
    [v1Email, v2Email, v3Email, ineligEmail].map((email, i) =>
      request('/auth/register', {
        method: 'POST',
        body: {
          fullName: `M7 Voter ${i + 1}`,
          email,
          password,
          confirmPassword: password,
        },
      })
    )
  );

  const v1Id = new mongoose.Types.ObjectId(r1.data.user.id);
  const v2Id = new mongoose.Types.ObjectId(r2.data.user.id);
  const v3Id = new mongoose.Types.ObjectId(r3.data.user.id);
  const ineligId = new mongoose.Types.ObjectId(rInelig.data.user.id);
  createdUserIds.push(v1Id, v2Id, v3Id, ineligId);

  const [l1, l2, l3, lInelig, lAdmin] = await Promise.all([
    request('/auth/login', { method: 'POST', body: { email: v1Email, password } }),
    request('/auth/login', { method: 'POST', body: { email: v2Email, password } }),
    request('/auth/login', { method: 'POST', body: { email: v3Email, password } }),
    request('/auth/login', { method: 'POST', body: { email: ineligEmail, password } }),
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
  const v3Cookie = l3.cookie;
  const ineligCookie = lInelig.cookie;
  const adminCookie = lAdmin.cookie;
  const adminId = new mongoose.Types.ObjectId(lAdmin.data.user.id);

  const now = Date.now();
  const [elecActive, elecCompleted, elecFuture] = await Election.insertMany([
    {
      title: 'M7 Active Election',
      description: 'Open now for voting',
      startDate: new Date(now - 3600 * 1000),
      endDate: new Date(now + 86400 * 1000),
      status: 'active',
      createdBy: adminId,
    },
    {
      title: 'M7 Completed Election',
      description: 'Already closed',
      startDate: new Date(now - 86400 * 1000),
      endDate: new Date(now - 3600 * 1000),
      status: 'completed',
      createdBy: adminId,
    },
    {
      title: 'M7 Future Window Election',
      description: 'Active status but startDate in future',
      startDate: new Date(now + 3600 * 1000),
      endDate: new Date(now + 86400 * 1000),
      status: 'active',
      createdBy: adminId,
    },
  ]);
  createdElectionIds.push(elecActive._id, elecCompleted._id, elecFuture._id);

  const [cand1, cand2, candOther] = await Candidate.insertMany([
    { electionId: elecActive._id, name: 'Candidate Alpha', partyOrAffiliation: 'A' },
    { electionId: elecActive._id, name: 'Candidate Beta', partyOrAffiliation: 'B' },
    { electionId: elecCompleted._id, name: 'Candidate Other', partyOrAffiliation: 'C' },
  ]);

  await VoterEligibility.insertMany([
    { electionId: elecActive._id, voterId: v1Id, eligibilityStatus: 'eligible' },
    { electionId: elecActive._id, voterId: v2Id, eligibilityStatus: 'eligible' },
    { electionId: elecActive._id, voterId: v3Id, eligibilityStatus: 'eligible' },
    { electionId: elecCompleted._id, voterId: v1Id, eligibilityStatus: 'eligible' },
    { electionId: elecFuture._id, voterId: v1Id, eligibilityStatus: 'eligible' },
  ]);

  await t.test('2. Unauthenticated user attempts to vote (401)', async () => {
    const res = await request('/votes/submit', {
      method: 'POST',
      body: { electionId: elecActive._id, candidateId: cand1._id },
    });
    assert.equal(res.status, 401);
  });

  await t.test('3. Admin attempts to vote through voter API (403)', async () => {
    const res = await request('/votes/submit', {
      method: 'POST',
      cookie: adminCookie,
      body: { electionId: elecActive._id, candidateId: cand1._id },
    });
    assert.equal(res.status, 403);
  });

  await t.test('4. Ineligible voter attempts to vote (403)', async () => {
    const res = await request('/votes/submit', {
      method: 'POST',
      cookie: ineligCookie,
      body: { electionId: elecActive._id, candidateId: cand1._id },
    });
    assert.equal(res.status, 403);
  });

  await t.test('5. Voter attempts to vote in a completed election (400)', async () => {
    const res = await request('/votes/submit', {
      method: 'POST',
      cookie: v1Cookie,
      body: { electionId: elecCompleted._id, candidateId: candOther._id },
    });
    assert.equal(res.status, 400);
  });

  await t.test('6. Voter attempts to vote before election startDate (400)', async () => {
    const res = await request('/votes/submit', {
      method: 'POST',
      cookie: v1Cookie,
      body: { electionId: elecFuture._id, candidateId: cand1._id },
    });
    assert.equal(res.status, 400);
  });

  await t.test('7. Invalid candidate ID rejected (400 / 404)', async () => {
    const badFormat = await request('/votes/submit', {
      method: 'POST',
      cookie: v1Cookie,
      body: { electionId: elecActive._id, candidateId: 'not-an-objectid' },
    });
    assert.equal(badFormat.status, 400);

    const missingCand = await request('/votes/submit', {
      method: 'POST',
      cookie: v1Cookie,
      body: {
        electionId: elecActive._id,
        candidateId: new mongoose.Types.ObjectId().toString(),
      },
    });
    assert.equal(missingCand.status, 404);
  });

  await t.test('8. Candidate belongs to another election rejected (400)', async () => {
    const res = await request('/votes/submit', {
      method: 'POST',
      cookie: v1Cookie,
      body: { electionId: elecActive._id, candidateId: candOther._id },
    });
    assert.equal(res.status, 400);
  });

  await t.test('1 & 9. Eligible voter submits valid ballot and duplicate is rejected (409)', async () => {
    const res = await request('/votes/submit', {
      method: 'POST',
      cookie: v1Cookie,
      body: { electionId: elecActive._id, candidateId: cand1._id },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.success, true);
    assert.ok(res.data.receipt.receiptRef.startsWith('SB-'));
    assert.equal(res.data.receipt.candidateId, undefined);

    const dup = await request('/votes/submit', {
      method: 'POST',
      cookie: v1Cookie,
      body: { electionId: elecActive._id, candidateId: cand2._id },
    });
    assert.equal(dup.status, 409);
  });

  await t.test('10. Two simultaneous submissions by same voter result in only one accepted vote', async () => {
    const [a, b] = await Promise.all([
      request('/votes/submit', {
        method: 'POST',
        cookie: v2Cookie,
        body: { electionId: elecActive._id, candidateId: cand1._id },
      }),
      request('/votes/submit', {
        method: 'POST',
        cookie: v2Cookie,
        body: { electionId: elecActive._id, candidateId: cand2._id },
      }),
    ]);

    const statuses = [a.status, b.status].sort((x, y) => x - y);
    assert.deepEqual(statuses, [201, 409]);
  });

  await t.test('11. Two different voters submit votes concurrently with unique sequence numbers', async () => {
    // Register v4 for concurrent test alongside v3
    const v4Email = `m7.v4.${Date.now()}@example.com`;
    const r4 = await request('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'M7 Voter 4',
        email: v4Email,
        password,
        confirmPassword: password,
      },
    });
    const v4Id = new mongoose.Types.ObjectId(r4.data.user.id);
    createdUserIds.push(v4Id);
    await VoterEligibility.create({
      electionId: elecActive._id,
      voterId: v4Id,
      eligibilityStatus: 'eligible',
    });
    const l4 = await request('/auth/login', {
      method: 'POST',
      body: { email: v4Email, password },
    });

    const [res3, res4] = await Promise.all([
      request('/votes/submit', {
        method: 'POST',
        cookie: v3Cookie,
        body: { electionId: elecActive._id, candidateId: cand1._id },
      }),
      request('/votes/submit', {
        method: 'POST',
        cookie: l4.cookie,
        body: { electionId: elecActive._id, candidateId: cand2._id },
      }),
    ]);

    assert.equal(res3.status, 201);
    assert.equal(res4.status, 201);

    const ballots = await Ballot.find({ electionId: elecActive._id })
      .sort({ sequenceNumber: 1 })
      .lean();
    assert.equal(ballots.length, 4);
    assert.deepEqual(
      ballots.map((b) => b.sequenceNumber),
      [1, 2, 3, 4]
    );
  });

  await t.test('12 & 13. Simulated DB failure aborts transaction with zero partial records', async () => {
    const v5Email = `m7.v5.${Date.now()}@example.com`;
    const r5 = await request('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'M7 Voter 5',
        email: v5Email,
        password,
        confirmPassword: password,
      },
    });
    const v5Id = new mongoose.Types.ObjectId(r5.data.user.id);
    createdUserIds.push(v5Id);
    await VoterEligibility.create({
      electionId: elecActive._id,
      voterId: v5Id,
      eligibilityStatus: 'eligible',
    });

    const ballotCountBefore = await Ballot.countDocuments({ electionId: elecActive._id });

    await assert.rejects(
      () =>
        voteService.submitVote(v5Id.toString(), elecActive._id.toString(), cand1._id.toString(), {
          beforeBallotInsert: async () => {
            throw new Error('Simulated mid-transaction DB failure');
          },
        }),
      /Simulated mid-transaction DB failure/
    );

    const partAfter = await VoterParticipation.findOne({
      electionId: elecActive._id,
      voterId: v5Id,
    });
    const ballotCountAfter = await Ballot.countDocuments({ electionId: elecActive._id });

    assert.equal(partAfter, null);
    assert.equal(ballotCountAfter, ballotCountBefore);
  });

  await t.test('14, 15 & 16. Verify privacy separation in DB and voter APIs', async () => {
    const ballots = await Ballot.find({ electionId: elecActive._id }).lean();
    for (const b of ballots) {
      assert.equal(b.voterId, undefined);
      assert.equal(b.email, undefined);
      assert.equal(b.fullName, undefined);
    }

    const parts = await VoterParticipation.find({ electionId: elecActive._id }).lean();
    for (const p of parts) {
      assert.equal(p.candidateId, undefined);
      assert.equal(p.ballotId, undefined);
    }

    const detailsRes = await request(`/voter/elections/${elecActive._id}`, {
      cookie: v1Cookie,
    });
    assert.equal(detailsRes.status, 200);
    assert.equal(detailsRes.data.participation.hasVoted, true);
    assert.equal(detailsRes.data.participation.candidateId, undefined);
  });
});

