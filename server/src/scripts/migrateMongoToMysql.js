require('dotenv').config();

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const mongoose = require('mongoose');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const CPP_VERIFIER_EXE = path.resolve(
  __dirname,
  '../../../cpp-integrity/build/ballot-verifier.exe'
);

function mapCheckpointSource(source) {
  if (source === 'cpp-verifier') return 'cpp_verifier';
  if (source === 'admin') return 'admin';
  return 'system';
}

async function migrateCollection(name, docs, handler) {
  let migrated = 0;
  let skipped = 0;
  const failures = [];

  for (const doc of docs) {
    try {
      const result = await handler(doc);
      if (result === 'skipped') {
        skipped += 1;
      } else {
        migrated += 1;
      }
    } catch (err) {
      failures.push({
        collection: name,
        id: doc._id ? doc._id.toString() : '(unknown)',
        reason: err.message,
      });
    }
  }

  return { name, sourceCount: docs.length, migrated, skipped, failures };
}

async function runMigration() {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const db = mongoose.connection.db;

  try {
    const [
      users,
      elections,
      candidates,
      eligibilities,
      participations,
      ballots,
      counters,
      checkpoints,
      auditLogs,
    ] = await Promise.all([
      db.collection('users').find({}).toArray(),
      db.collection('elections').find({}).toArray(),
      db.collection('candidates').find({}).toArray(),
      db.collection('votereligibilities').find({}).toArray(),
      db.collection('voterparticipations').find({}).toArray(),
      db.collection('ballots').find({}).toArray(),
      db.collection('electioncounters').find({}).toArray(),
      db.collection('integritycheckpoints').find({}).toArray(),
      db.collection('auditlogs').find({}).toArray(),
    ]);

    const summary = [];

    // 1. Users
    summary.push(
      await migrateCollection('users', users, async (u) => {
        const id = u._id.toString();
        const existing = await prisma.user.findUnique({ where: { id } });
        if (existing) return 'skipped';
        await prisma.user.create({
          data: {
            id,
            fullName: u.fullName,
            email: u.email,
            passwordHash: u.passwordHash,
            role: u.role || 'voter',
            accountStatus: u.accountStatus || 'active',
            createdAt: u.createdAt ? new Date(u.createdAt) : new Date(),
            updatedAt: u.updatedAt ? new Date(u.updatedAt) : new Date(),
          },
        });
        return 'migrated';
      })
    );

    // 2. Elections
    summary.push(
      await migrateCollection('elections', elections, async (e) => {
        const id = e._id.toString();
        const existing = await prisma.election.findUnique({ where: { id } });
        if (existing) return 'skipped';
        await prisma.election.create({
          data: {
            id,
            title: e.title,
            description: e.description,
            startDate: new Date(e.startDate),
            endDate: new Date(e.endDate),
            status: e.status || 'draft',
            createdBy: e.createdBy.toString(),
            resultsPublished: Boolean(e.resultsPublished),
            resultsPublishedAt: e.resultsPublishedAt ? new Date(e.resultsPublishedAt) : null,
            createdAt: e.createdAt ? new Date(e.createdAt) : new Date(),
            updatedAt: e.updatedAt ? new Date(e.updatedAt) : new Date(),
          },
        });
        return 'migrated';
      })
    );

    // 3. Candidates
    summary.push(
      await migrateCollection('candidates', candidates, async (c) => {
        const id = c._id.toString();
        const existing = await prisma.candidate.findUnique({ where: { id } });
        if (existing) return 'skipped';
        await prisma.candidate.create({
          data: {
            id,
            electionId: c.electionId.toString(),
            name: c.name,
            description: c.description || '',
            partyOrAffiliation: c.partyOrAffiliation || 'Independent',
            profileImage: c.profileImage || null,
            createdAt: c.createdAt ? new Date(c.createdAt) : new Date(),
          },
        });
        return 'migrated';
      })
    );

    // 4. VoterEligibility
    summary.push(
      await migrateCollection('voter_eligibilities', eligibilities, async (v) => {
        const id = v._id.toString();
        const existing = await prisma.voterEligibility.findUnique({ where: { id } });
        if (existing) return 'skipped';
        await prisma.voterEligibility.create({
          data: {
            id,
            electionId: v.electionId.toString(),
            voterId: v.voterId.toString(),
            eligibilityStatus: v.eligibilityStatus || 'eligible',
            verifiedAt: v.verifiedAt ? new Date(v.verifiedAt) : null,
          },
        });
        return 'migrated';
      })
    );

    // 5. VoterParticipation
    summary.push(
      await migrateCollection('voter_participations', participations, async (p) => {
        const id = p._id.toString();
        const existing = await prisma.voterParticipation.findUnique({ where: { id } });
        if (existing) return 'skipped';
        await prisma.voterParticipation.create({
          data: {
            id,
            electionId: p.electionId.toString(),
            voterId: p.voterId.toString(),
            hasVoted: Boolean(p.hasVoted),
            submittedAt: p.submittedAt ? new Date(p.submittedAt) : null,
          },
        });
        return 'migrated';
      })
    );

    // 6. ElectionCounters
    summary.push(
      await migrateCollection('election_counters', counters, async (cnt) => {
        const id = cnt._id.toString();
        const existing = await prisma.electionCounter.findUnique({ where: { id } });
        if (existing) return 'skipped';
        await prisma.electionCounter.create({
          data: {
            id,
            electionId: cnt.electionId.toString(),
            lastSequence: cnt.lastSequence || 0,
          },
        });
        return 'migrated';
      })
    );

    // 7. Ballots
    summary.push(
      await migrateCollection('ballots', ballots, async (b) => {
        const id = b._id.toString();
        const existing = await prisma.ballot.findUnique({ where: { id } });
        if (existing) return 'skipped';
        await prisma.ballot.create({
          data: {
            id,
            electionId: b.electionId.toString(),
            candidateId: b.candidateId.toString(),
            sequenceNumber: b.sequenceNumber,
            previousHash: b.previousHash,
            recordHash: b.recordHash,
            hashVersion: b.hashVersion || 'SHA256-v1',
            createdAt: b.createdAt ? new Date(b.createdAt) : new Date(),
          },
        });
        return 'migrated';
      })
    );

    // 8. IntegrityCheckpoints
    summary.push(
      await migrateCollection('integrity_checkpoints', checkpoints, async (cp) => {
        const id = cp._id.toString();
        const existing = await prisma.integrityCheckpoint.findUnique({ where: { id } });
        if (existing) return 'skipped';
        await prisma.integrityCheckpoint.create({
          data: {
            id,
            electionId: cp.electionId.toString(),
            lastSequenceNumber: cp.lastSequenceNumber,
            latestRecordHash: cp.latestRecordHash,
            hashVersion: cp.hashVersion || 'SHA256-v1',
            checkpointSource: mapCheckpointSource(cp.checkpointSource),
            createdAt: cp.createdAt ? new Date(cp.createdAt) : new Date(),
          },
        });
        return 'migrated';
      })
    );

    // 9. AuditLogs
    summary.push(
      await migrateCollection('audit_logs', auditLogs, async (a) => {
        const id = a._id.toString();
        const existing = await prisma.auditLog.findUnique({ where: { id } });
        if (existing) return 'skipped';
        await prisma.auditLog.create({
          data: {
            id,
            actorId: a.actorId ? a.actorId.toString() : null,
            eventType: a.eventType || 'system',
            action: a.action,
            entityType: a.entityType,
            entityId: a.entityId ? a.entityId.toString() : null,
            status: a.status || 'success',
            details: a.details || {},
            createdAt: a.createdAt ? new Date(a.createdAt) : new Date(),
          },
        });
        return 'migrated';
      })
    );

    // Count comparison
    const destCounts = {
      users: await prisma.user.count(),
      elections: await prisma.election.count(),
      candidates: await prisma.candidate.count(),
      voter_eligibilities: await prisma.voterEligibility.count(),
      voter_participations: await prisma.voterParticipation.count(),
      election_counters: await prisma.electionCounter.count(),
      ballots: await prisma.ballot.count(),
      integrity_checkpoints: await prisma.integrityCheckpoint.count(),
      audit_logs: await prisma.auditLog.count(),
    };

    console.log('\n=== MIGRATION SUMMARY ===');
    for (const s of summary) {
      console.log(
        `${s.name}: source=${s.sourceCount}, migrated=${s.migrated}, skipped=${s.skipped}, dest=${destCounts[s.name]}, failures=${s.failures.length}`
      );
      if (s.failures.length > 0) {
        console.error('Failures:', JSON.stringify(s.failures, null, 2));
      }
    }

    // Verify ballot hashes & C++ verifier compatibility
    const mysqlBallots = await prisma.ballot.findMany({
      orderBy: [{ electionId: 'asc' }, { sequenceNumber: 'asc' }],
    });

    const ballotsByElection = new Map();
    for (const b of mysqlBallots) {
      if (!ballotsByElection.has(b.electionId)) {
        ballotsByElection.set(b.electionId, []);
      }
      ballotsByElection.get(b.electionId).push(b);
    }

    console.log('\n=== C++ VERIFIER CHECK ON MIGRATED MYSQL BALLOTS ===');
    for (const [electionId, eBallots] of ballotsByElection.entries()) {
      const exportPayload = {
        electionId,
        hashVersion: 'SHA256-v1',
        genesisHash: '0'.repeat(64),
        ballotCount: eBallots.length,
        ballots: eBallots.map((b) => ({
          electionId: b.electionId,
          sequenceNumber: b.sequenceNumber,
          candidateId: b.candidateId,
          previousHash: b.previousHash,
          recordHash: b.recordHash,
          hashVersion: b.hashVersion,
        })),
      };

      const tmpFile = path.join(os.tmpdir(), `sb_mysql_verify_${electionId}.json`);
      fs.writeFileSync(tmpFile, JSON.stringify(exportPayload), 'utf8');
      try {
        const out = execFileSync(CPP_VERIFIER_EXE, [tmpFile], { encoding: 'utf8' });
        console.log(`Election ${electionId}: ${out.trim().replace(/\r?\n/g, ' | ')}`);
      } finally {
        if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      }
    }
  } finally {
    await prisma.$disconnect();
    await mongoose.connection.close();
  }
}

runMigration().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});

