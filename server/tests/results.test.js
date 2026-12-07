require('dotenv').config();

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const app = require('../src/app');
const { prisma } = require('../src/config/prisma');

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
  await prisma.$connect();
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
    await prisma.integrityCheckpoint.deleteMany({ where: { electionId: { in: createdElectionIds } } });
    await prisma.ballot.deleteMany({ where: { electionId: { in: createdElectionIds } } });
    await prisma.electionCounter.deleteMany({ where: { electionId: { in: createdElectionIds } } });
    await prisma.voterParticipation.deleteMany({ where: { electionId: { in: createdElectionIds } } });
    await prisma.voterEligibility.deleteMany({ where: { electionId: { in: createdElectionIds } } });
    await prisma.candidate.deleteMany({ where: { electionId: { in: createdElectionIds } } });
    await prisma.election.deleteMany({ where: { id: { in: createdElectionIds } } });
    await prisma.auditLog.deleteMany({ where: { entityId: { in: createdElectionIds } } });
  }
  if (createdUserIds.length > 0) {
    await prisma.auditLog.deleteMany({
      where: {
        OR: [{ actorId: { in: createdUserIds } }, { entityId: { in: createdUserIds } }],
      },
    });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await prisma.$disconnect();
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
  const v1Id = r1.data.user.id;
  const v2Id = r2.data.user.id;
  const v3Id = r3.data.user.id;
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
  const adminId = lAdmin.data.user.id;

  const now = Date.now();
  const [elecMain, elecTie, elecTampered] = await Promise.all([
    prisma.election.create({
      data: {
        title: 'M12 Main Election',
        description: 'Winner test',
        startDate: new Date(now - 3600 * 1000),
        endDate: new Date(now + 86400 * 1000),
        status: 'active',
        createdBy: adminId,
      },
    }),
    prisma.election.create({
      data: {
        title: 'M12 Tie Election',
        description: 'Tie test',
        startDate: new Date(now - 3600 * 1000),
        endDate: new Date(now + 86400 * 1000),
        status: 'active',
        createdBy: adminId,
      },
    }),
    prisma.election.create({
      data: {
        title: 'M12 Tampered Election',
        description: 'Tamper block test',
        startDate: new Date(now - 3600 * 1000),
        endDate: new Date(now + 86400 * 1000),
        status: 'active',
        createdBy: adminId,
      },
    }),
  ]);
  createdElectionIds.push(elecMain.id, elecTie.id, elecTampered.id);

  const [cMain1, cMain2, cTie1, cTie2, cTamp1] = await Promise.all([
    prisma.candidate.create({ data: { electionId: elecMain.id, name: 'Main Winner', partyOrAffiliation: 'A' } }),
    prisma.candidate.create({ data: { electionId: elecMain.id, name: 'Main RunnerUp', partyOrAffiliation: 'B' } }),
    prisma.candidate.create({ data: { electionId: elecTie.id, name: 'Tie Candidate 1', partyOrAffiliation: 'X' } }),
    prisma.candidate.create({ data: { electionId: elecTie.id, name: 'Tie Candidate 2', partyOrAffiliation: 'Y' } }),
    prisma.candidate.create({ data: { electionId: elecTampered.id, name: 'Tampered Candidate', partyOrAffiliation: 'Z' } }),
  ]);

  await prisma.voterEligibility.createMany({
    data: [
      { electionId: elecMain.id, voterId: v1Id, eligibilityStatus: 'eligible' },
      { electionId: elecMain.id, voterId: v2Id, eligibilityStatus: 'eligible' },
      { electionId: elecMain.id, voterId: v3Id, eligibilityStatus: 'eligible' },
      { electionId: elecTie.id, voterId: v1Id, eligibilityStatus: 'eligible' },
      { electionId: elecTie.id, voterId: v2Id, eligibilityStatus: 'eligible' },
      { electionId: elecTampered.id, voterId: v1Id, eligibilityStatus: 'eligible' },
    ],
  });

  assert.equal(
    (await request('/votes/submit', { method: 'POST', cookie: l1.cookie, body: { electionId: elecMain.id, candidateId: cMain1.id } })).status,
    201
  );
  assert.equal(
    (await request('/votes/submit', { method: 'POST', cookie: l2.cookie, body: { electionId: elecMain.id, candidateId: cMain1.id } })).status,
    201
  );
  assert.equal(
    (await request('/votes/submit', { method: 'POST', cookie: l3.cookie, body: { electionId: elecMain.id, candidateId: cMain2.id } })).status,
    201
  );

  assert.equal(
    (await request('/votes/submit', { method: 'POST', cookie: l1.cookie, body: { electionId: elecTie.id, candidateId: cTie1.id } })).status,
    201
  );
  assert.equal(
    (await request('/votes/submit', { method: 'POST', cookie: l2.cookie, body: { electionId: elecTie.id, candidateId: cTie2.id } })).status,
    201
  );

  assert.equal(
    (await request('/votes/submit', { method: 'POST', cookie: l1.cookie, body: { electionId: elecTampered.id, candidateId: cTamp1.id } })).status,
    201
  );

  await t.test('Unauthenticated users cannot access results (401)', async () => {
    assert.equal((await request('/results/summary')).status, 401);
    assert.equal((await request(`/results/${elecMain.id}`)).status, 401);
  });

  await t.test('Active elections do not reveal provisional vote counts', async () => {
    const res = await request(`/results/${elecMain.id}`, { cookie: l1.cookie });
    assert.equal(res.status, 200);
    assert.equal(res.data.published, false);
    assert.equal(res.data.totalVotes, null);
    assert.equal(res.data.candidates.length, 0);

    const finRes = await request(`/elections/${elecMain.id}/finalize-results`, {
      method: 'POST',
      cookie: adminCookie,
    });
    assert.equal(finRes.status, 400);
  });

  await t.test('Voter cannot finalize results (403)', async () => {
    const res = await request(`/elections/${elecMain.id}/finalize-results`, {
      method: 'POST',
      cookie: l1.cookie,
    });
    assert.equal(res.status, 403);
  });

  await t.test('Admin finalizes valid completed elections and both Admin & Voter see accurate counts', async () => {
    await request(`/elections/${elecMain.id}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'completed' },
    });

    const finRes = await request(`/elections/${elecMain.id}/finalize-results`, {
      method: 'POST',
      cookie: adminCookie,
    });
    assert.equal(finRes.status, 200);
    assert.equal(finRes.data.election.resultsPublished, true);

    const [adminView, voterView] = await Promise.all([
      request(`/results/${elecMain.id}`, { cookie: adminCookie }),
      request(`/results/${elecMain.id}`, { cookie: l1.cookie }),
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
    await request(`/elections/${elecTie.id}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'completed' },
    });
    await request(`/elections/${elecTie.id}/finalize-results`, {
      method: 'POST',
      cookie: adminCookie,
    });

    const res = await request(`/results/${elecTie.id}`, { cookie: l1.cookie });
    assert.equal(res.status, 200);
    assert.equal(res.data.published, true);
    assert.equal(res.data.isTie, true);
    assert.equal(res.data.winners.length, 2);
    assert.equal(res.data.winners[0].percentage, 50);
  });

  await t.test('Integrity verification failure prevents results publication (409)', async () => {
    await prisma.ballot.update({
      where: {
        electionId_sequenceNumber: { electionId: elecTampered.id, sequenceNumber: 1 },
      },
      data: { recordHash: 'f'.repeat(64) },
    });

    await request(`/elections/${elecTampered.id}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'completed' },
    });

    const finRes = await request(`/elections/${elecTampered.id}/finalize-results`, {
      method: 'POST',
      cookie: adminCookie,
    });
    assert.equal(finRes.status, 409);

    const viewRes = await request(`/results/${elecTampered.id}`, { cookie: l1.cookie });
    assert.equal(viewRes.data.published, false);
  });
});
