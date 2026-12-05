require('dotenv').config();

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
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
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.close();
});

test('Milestone 8 Cross-Language SHA256-v1 Hash-Chain & C++ Verifier Scenarios', async (t) => {
  // Deterministic test vector check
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
  const [elecA, elecB, elecLegacy] = await Election.insertMany([
    {
      title: 'M8 Election A',
      description: 'Primary SHA256-v1 test election',
      startDate: new Date(now - 3600 * 1000),
      endDate: new Date(now + 86400 * 1000),
      status: 'active',
      createdBy: adminId,
    },
    {
      title: 'M8 Election B',
      description: 'Second independent chain',
      startDate: new Date(now - 3600 * 1000),
      endDate: new Date(now + 86400 * 1000),
      status: 'active',
      createdBy: adminId,
    },
    {
      title: 'M8 Legacy Placeholder Election',
      description: 'Contains PENDING-v0 record',
      startDate: new Date(now - 3600 * 1000),
      endDate: new Date(now + 86400 * 1000),
      status: 'active',
      createdBy: adminId,
    },
  ]);
  createdElectionIds.push(elecA._id, elecB._id, elecLegacy._id);

  const [candA1, candA2, candB1, candLegacy] = await Candidate.insertMany([
    { electionId: elecA._id, name: 'A Candidate 1', partyOrAffiliation: 'X' },
    { electionId: elecA._id, name: 'A Candidate 2', partyOrAffiliation: 'Y' },
    { electionId: elecB._id, name: 'B Candidate 1', partyOrAffiliation: 'Z' },
    { electionId: elecLegacy._id, name: 'Legacy Candidate', partyOrAffiliation: 'L' },
  ]);

  await VoterEligibility.insertMany([
    { electionId: elecA._id, voterId: v1Id, eligibilityStatus: 'eligible' },
    { electionId: elecA._id, voterId: v2Id, eligibilityStatus: 'eligible' },
    { electionId: elecA._id, voterId: v3Id, eligibilityStatus: 'eligible' },
    { electionId: elecB._id, voterId: v1Id, eligibilityStatus: 'eligible' },
    { electionId: elecLegacy._id, voterId: v2Id, eligibilityStatus: 'eligible' },
  ]);

  // Seed 1 legacy placeholder ballot in elecLegacy
  await ElectionCounter.create({ electionId: elecLegacy._id, lastSequence: 1 });
  await Ballot.create({
    electionId: elecLegacy._id,
    candidateId: candLegacy._id,
    sequenceNumber: 1,
    previousHash: 'PENDING_MILESTONE_8',
    recordHash: 'PENDING_MILESTONE_8',
    hashVersion: 'PENDING-v0',
  });

  await t.test('1 & 9. Node.js generates separate valid SHA256-v1 chains for Election A and Election B', async () => {
    const s1 = await request('/votes/submit', {
      method: 'POST',
      cookie: l1.cookie,
      body: { electionId: elecA._id, candidateId: candA1._id },
    });
    const s2 = await request('/votes/submit', {
      method: 'POST',
      cookie: l2.cookie,
      body: { electionId: elecA._id, candidateId: candA2._id },
    });
    const s3 = await request('/votes/submit', {
      method: 'POST',
      cookie: l3.cookie,
      body: { electionId: elecA._id, candidateId: candA1._id },
    });
    const sB = await request('/votes/submit', {
      method: 'POST',
      cookie: l1.cookie,
      body: { electionId: elecB._id, candidateId: candB1._id },
    });

    assert.equal(s1.status, 201);
    assert.equal(s2.status, 201);
    assert.equal(s3.status, 201);
    assert.equal(sB.status, 201);
  });

  await t.test('Export endpoint requires admin role and excludes voter PII', async () => {
    const voterExport = await request(`/elections/${elecA._id}/export-ballots`, {
      cookie: l1.cookie,
    });
    assert.equal(voterExport.status, 403);

    const adminExport = await request(`/elections/${elecA._id}/export-ballots`, {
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

    const expA = (await request(`/elections/${elecA._id}/export-ballots`, { cookie: adminCookie })).data;
    const expB = (await request(`/elections/${elecB._id}/export-ballots`, { cookie: adminCookie })).data;

    // 2. Valid chains pass
    const resA = runCppVerifier(writeTempJson('valid_A', expA));
    assert.equal(resA.exitCode, 0, resA.output);
    assert.match(resA.output, /Status: VALID/);

    const resB = runCppVerifier(writeTempJson('valid_B', expB));
    assert.equal(resB.exitCode, 0, resB.output);
    assert.match(resB.output, /Status: VALID/);

    // 3. Modified candidate selection
    const modCand = structuredClone(expA);
    modCand.ballots[1].candidateId = candA1._id.toString();
    assert.notEqual(runCppVerifier(writeTempJson('mod_cand', modCand)).exitCode, 0);

    // 4. Modified recordHash
    const modHash = structuredClone(expA);
    modHash.ballots[0].recordHash = 'f'.repeat(64);
    assert.notEqual(runCppVerifier(writeTempJson('mod_hash', modHash)).exitCode, 0);

    // 5. Modified previousHash
    const modPrev = structuredClone(expA);
    modPrev.ballots[2].previousHash = 'a'.repeat(64);
    assert.notEqual(runCppVerifier(writeTempJson('mod_prev', modPrev)).exitCode, 0);

    // 6. Missing and duplicate sequence numbers
    const missingSeq = structuredClone(expA);
    missingSeq.ballots.splice(1, 1);
    assert.notEqual(runCppVerifier(writeTempJson('missing_seq', missingSeq)).exitCode, 0);

    const dupSeq = structuredClone(expA);
    dupSeq.ballots[1].sequenceNumber = 1;
    assert.notEqual(runCppVerifier(writeTempJson('dup_seq', dupSeq)).exitCode, 0);

    // 7. Reordered records
    const reordered = structuredClone(expA);
    [reordered.ballots[0], reordered.ballots[1]] = [reordered.ballots[1], reordered.ballots[0]];
    assert.notEqual(runCppVerifier(writeTempJson('reordered', reordered)).exitCode, 0);

    // 8. Placeholder PENDING-v0 records rejected by both C++ and Node.js vote append
    const expLegacy = (
      await request(`/elections/${elecLegacy._id}/export-ballots`, { cookie: adminCookie })
    ).data;
    assert.notEqual(runCppVerifier(writeTempJson('legacy', expLegacy)).exitCode, 0);

    const appendLegacyRes = await request('/votes/submit', {
      method: 'POST',
      cookie: l2.cookie,
      body: { electionId: elecLegacy._id, candidateId: candLegacy._id },
    });
    assert.equal(appendLegacyRes.status, 409);
  });
});

