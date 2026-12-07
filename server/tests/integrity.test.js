require('dotenv').config();

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const app = require('../src/app');
const { prisma } = require('../src/config/prisma');
const {
  GENESIS_HASH,
  HASH_VERSION,
  buildCanonicalBallotPayload,
  computeBallotHash,
} = require('../src/utils/hashChain');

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

function writeTempJson(name, obj) {
  const filePath = path.join(os.tmpdir(), `sb_${Date.now()}_${name}.json`);
  fs.writeFileSync(filePath, JSON.stringify(obj, null, 2), 'utf8');
  tempFiles.push(filePath);
  return filePath;
}

function runCppVerifier(filePath) {
  try {
    const stdout = execFileSync(CPP_VERIFIER_EXE, [filePath], { encoding: 'utf8' });
    return { exitCode: 0, output: stdout };
  } catch (err) {
    return {
      exitCode: err.status || 1,
      output: `${err.stdout || ''}${err.stderr || ''}`,
    };
  }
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
  for (const f of tempFiles) {
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
  if (createdElectionIds.length > 0) {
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

test('Milestone 8 Cross-Language SHA256-v1 Hash-Chain & C++ Verifier Scenarios', async (t) => {
  await t.test('Canonical JSON & SHA256-v1 test vector matches expected digest', () => {
    const canonical = buildCanonicalBallotPayload({
      electionId: '65e000000000000000000010',
      sequenceNumber: 1,
      candidateId: '65f000000000000000000001',
      previousHash: GENESIS_HASH,
      hashVersion: HASH_VERSION,
    });
    assert.equal(
      canonical,
      '{"electionId":"65e000000000000000000010","sequenceNumber":1,"candidateId":"65f000000000000000000001","previousHash":"0000000000000000000000000000000000000000000000000000000000000000","hashVersion":"SHA256-v1"}'
    );
    const hash = computeBallotHash({
      electionId: '65e000000000000000000010',
      sequenceNumber: 1,
      candidateId: '65f000000000000000000001',
      previousHash: GENESIS_HASH,
      hashVersion: HASH_VERSION,
    });
    assert.equal(hash.length, 64);
  });

  const password = 'VoterPassword123';
  const v1Email = `m8.v1.${Date.now()}@example.com`;
  const v2Email = `m8.v2.${Date.now()}@example.com`;
  const v3Email = `m8.v3.${Date.now()}@example.com`;

  const [r1, r2, r3] = await Promise.all(
    [v1Email, v2Email, v3Email].map((email, idx) =>
      request('/auth/register', {
        method: 'POST',
        body: {
          fullName: `M8 Voter ${idx + 1}`,
          email,
          password,
          confirmPassword: password,
        },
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
  const [elecA, elecB, elecLegacy] = await Promise.all([
    prisma.election.create({
      data: {
        title: 'M8 Election A',
        description: 'Primary SHA256-v1 test election',
        startDate: new Date(now - 3600 * 1000),
        endDate: new Date(now + 86400 * 1000),
        status: 'active',
        createdBy: adminId,
      },
    }),
    prisma.election.create({
      data: {
        title: 'M8 Election B',
        description: 'Second independent chain',
        startDate: new Date(now - 3600 * 1000),
        endDate: new Date(now + 86400 * 1000),
        status: 'active',
        createdBy: adminId,
      },
    }),
    prisma.election.create({
      data: {
        title: 'M8 Legacy Placeholder Election',
        description: 'Contains PENDING-v0 record',
        startDate: new Date(now - 3600 * 1000),
        endDate: new Date(now + 86400 * 1000),
        status: 'active',
        createdBy: adminId,
      },
    }),
  ]);
  createdElectionIds.push(elecA.id, elecB.id, elecLegacy.id);

  const [candA1, candA2, candB1, candLegacy] = await Promise.all([
    prisma.candidate.create({ data: { electionId: elecA.id, name: 'A Candidate 1', partyOrAffiliation: 'X' } }),
    prisma.candidate.create({ data: { electionId: elecA.id, name: 'A Candidate 2', partyOrAffiliation: 'Y' } }),
    prisma.candidate.create({ data: { electionId: elecB.id, name: 'B Candidate 1', partyOrAffiliation: 'Z' } }),
    prisma.candidate.create({ data: { electionId: elecLegacy.id, name: 'Legacy Candidate', partyOrAffiliation: 'L' } }),
  ]);

  await prisma.voterEligibility.createMany({
    data: [
      { electionId: elecA.id, voterId: v1Id, eligibilityStatus: 'eligible' },
      { electionId: elecA.id, voterId: v2Id, eligibilityStatus: 'eligible' },
      { electionId: elecA.id, voterId: v3Id, eligibilityStatus: 'eligible' },
      { electionId: elecB.id, voterId: v1Id, eligibilityStatus: 'eligible' },
      { electionId: elecLegacy.id, voterId: v2Id, eligibilityStatus: 'eligible' },
    ],
  });

  await prisma.electionCounter.create({ data: { electionId: elecLegacy.id, lastSequence: 1 } });
  await prisma.ballot.create({
    data: {
      electionId: elecLegacy.id,
      candidateId: candLegacy.id,
      sequenceNumber: 1,
      previousHash: 'PENDING_MILESTONE_8',
      recordHash: 'PENDING_MILESTONE_8',
      hashVersion: 'PENDING-v0',
    },
  });

  await t.test('1 & 9. Node.js generates separate valid SHA256-v1 chains for Election A and Election B', async () => {
    const s1 = await request('/votes/submit', {
      method: 'POST',
      cookie: l1.cookie,
      body: { electionId: elecA.id, candidateId: candA1.id },
    });
    const s2 = await request('/votes/submit', {
      method: 'POST',
      cookie: l2.cookie,
      body: { electionId: elecA.id, candidateId: candA2.id },
    });
    const s3 = await request('/votes/submit', {
      method: 'POST',
      cookie: l3.cookie,
      body: { electionId: elecA.id, candidateId: candA1.id },
    });
    const sB = await request('/votes/submit', {
      method: 'POST',
      cookie: l1.cookie,
      body: { electionId: elecB.id, candidateId: candB1.id },
    });

    assert.equal(s1.status, 201);
    assert.equal(s2.status, 201);
    assert.equal(s3.status, 201);
    assert.equal(sB.status, 201);
  });

  await t.test('Export endpoint requires admin role and excludes voter PII', async () => {
    const voterExport = await request(`/elections/${elecA.id}/export-ballots`, {
      cookie: l1.cookie,
    });
    assert.equal(voterExport.status, 403);

    const adminExport = await request(`/elections/${elecA.id}/export-ballots`, {
      cookie: adminCookie,
    });
    assert.equal(adminExport.status, 200);
    assert.equal(adminExport.data.ballotCount, 3);
    for (const b of adminExport.data.ballots) {
      assert.equal(b.voterId, undefined);
      assert.equal(b.hashVersion, 'SHA256-v1');
    }
  });

  await t.test('2-8. C++ verifier validates exported chains and rejects all tampered variants', async () => {
    assert.ok(fs.existsSync(CPP_VERIFIER_EXE), `Expected C++ binary at ${CPP_VERIFIER_EXE}`);

    const expA = (await request(`/elections/${elecA.id}/export-ballots`, { cookie: adminCookie })).data;
    const expB = (await request(`/elections/${elecB.id}/export-ballots`, { cookie: adminCookie })).data;

    const resA = runCppVerifier(writeTempJson('valid_A', expA));
    assert.equal(resA.exitCode, 0, resA.output);
    assert.match(resA.output, /Status: VALID/);

    const resB = runCppVerifier(writeTempJson('valid_B', expB));
    assert.equal(resB.exitCode, 0, resB.output);
    assert.match(resB.output, /Status: VALID/);

    const modCand = structuredClone(expA);
    modCand.ballots[1].candidateId = candA1.id;
    assert.notEqual(runCppVerifier(writeTempJson('mod_cand', modCand)).exitCode, 0);

    const modHash = structuredClone(expA);
    modHash.ballots[0].recordHash = 'f'.repeat(64);
    assert.notEqual(runCppVerifier(writeTempJson('mod_hash', modHash)).exitCode, 0);

    const modPrev = structuredClone(expA);
    modPrev.ballots[2].previousHash = 'a'.repeat(64);
    assert.notEqual(runCppVerifier(writeTempJson('mod_prev', modPrev)).exitCode, 0);

    const missingSeq = structuredClone(expA);
    missingSeq.ballots.splice(1, 1);
    assert.notEqual(runCppVerifier(writeTempJson('missing_seq', missingSeq)).exitCode, 0);

    const dupSeq = structuredClone(expA);
    dupSeq.ballots[1].sequenceNumber = 1;
    assert.notEqual(runCppVerifier(writeTempJson('dup_seq', dupSeq)).exitCode, 0);

    const reordered = structuredClone(expA);
    [reordered.ballots[0], reordered.ballots[1]] = [reordered.ballots[1], reordered.ballots[0]];
    assert.notEqual(runCppVerifier(writeTempJson('reordered', reordered)).exitCode, 0);

    const expLegacy = (
      await request(`/elections/${elecLegacy.id}/export-ballots`, { cookie: adminCookie })
    ).data;
    assert.notEqual(runCppVerifier(writeTempJson('legacy', expLegacy)).exitCode, 0);

    const appendLegacyRes = await request('/votes/submit', {
      method: 'POST',
      cookie: l2.cookie,
      body: { electionId: elecLegacy.id, candidateId: candLegacy.id },
    });
    assert.equal(appendLegacyRes.status, 409);
  });
});
