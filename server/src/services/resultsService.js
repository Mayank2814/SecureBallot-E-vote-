const { prisma } = require('../config/prisma');
const {
  GENESIS_HASH,
  HASH_VERSION,
  computeBallotHash,
  isValidSha256Hex,
} = require('../utils/hashChain');
const { recordAuditEvent } = require('./auditService');

function createError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Verifies the SHA256-v1 hash chain for an election's ballots in-process.
 */
function verifyBallotChain(electionId, ballots) {
  let expectedPrevHash = GENESIS_HASH;

  for (let i = 0; i < ballots.length; i += 1) {
    const b = ballots[i];
    const expectedSeq = i + 1;

    if (b.sequenceNumber !== expectedSeq) {
      return {
        valid: false,
        reason: `Sequence mismatch at index ${i}: expected ${expectedSeq}, found ${b.sequenceNumber}`,
      };
    }

    if (b.hashVersion !== HASH_VERSION) {
      return {
        valid: false,
        reason: `Unsupported or placeholder hashVersion "${b.hashVersion}" at sequence #${expectedSeq}`,
      };
    }

    if (!isValidSha256Hex(b.previousHash) || !isValidSha256Hex(b.recordHash)) {
      return {
        valid: false,
        reason: `Invalid SHA-256 hash format at sequence #${expectedSeq}`,
      };
    }

    if (b.previousHash !== expectedPrevHash) {
      return {
        valid: false,
        reason: `Broken previousHash link at sequence #${expectedSeq}`,
      };
    }

    const recalculated = computeBallotHash({
      electionId: electionId.toString(),
      sequenceNumber: b.sequenceNumber,
      candidateId: b.candidateId.toString(),
      previousHash: b.previousHash,
      hashVersion: b.hashVersion,
    });

    if (recalculated !== b.recordHash) {
      return {
        valid: false,
        reason: `recordHash mismatch at sequence #${expectedSeq}: ballot data may be tampered`,
      };
    }

    expectedPrevHash = recalculated;
  }

  return { valid: true, lastHash: expectedPrevHash };
}

/**
 * Verifies ballot chain integrity and publishes official results for a completed election.
 */
async function finalizeElectionResults(electionId, adminId) {
  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election) {
    throw createError(404, 'Election not found');
  }

  if (election.status !== 'completed') {
    throw createError(
      400,
      `Results can only be finalized after the election is completed (current status: ${election.status}).`
    );
  }

  if (election.resultsPublished) {
    return { election: { ...election, _id: election.id }, alreadyPublished: true };
  }

  const ballots = await prisma.ballot.findMany({
    where: { electionId },
    select: {
      electionId: true,
      candidateId: true,
      sequenceNumber: true,
      previousHash: true,
      recordHash: true,
      hashVersion: true,
    },
    orderBy: { sequenceNumber: 'asc' },
  });

  if (ballots.length > 0) {
    const verification = verifyBallotChain(electionId, ballots);
    if (!verification.valid) {
      await recordAuditEvent({
        actorId: adminId,
        eventType: 'integrity',
        action: 'RESULTS_FINALIZATION_FAILED',
        entityType: 'IntegrityCheckpoint',
        entityId: election.id,
        status: 'failure',
        details: { reason: verification.reason, ballotCount: ballots.length },
      });
      throw createError(409, `Integrity verification failed: ${verification.reason}`);
    }

    const lastBallot = ballots[ballots.length - 1];
    await prisma.integrityCheckpoint.create({
      data: {
        electionId: election.id,
        lastSequenceNumber: lastBallot.sequenceNumber,
        latestRecordHash: lastBallot.recordHash,
        hashVersion: HASH_VERSION,
        checkpointSource: 'system',
      },
    });
  }

  const updated = await prisma.election.update({
    where: { id: election.id },
    data: {
      resultsPublished: true,
      resultsPublishedAt: new Date(),
    },
  });

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'integrity',
    action: 'RESULTS_FINALIZED',
    entityType: 'Election',
    entityId: updated.id,
    status: 'success',
    details: { ballotCount: ballots.length },
  });

  return { election: { ...updated, _id: updated.id }, alreadyPublished: false };
}

/**
 * Returns aggregate summary stats and discoverable elections for the /results page.
 * Never exposes provisional vote counts for unpublished/active elections.
 */
async function getResultsSummary() {
  const elections = await prisma.election.findMany({
    where: { status: { not: 'draft' } },
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      startDate: true,
      endDate: true,
      resultsPublished: true,
      resultsPublishedAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const electionIds = elections.map((e) => e.id);
  const publishedIds = elections
    .filter((e) => e.status === 'completed' && e.resultsPublished)
    .map((e) => e.id);

  const [totalCandidates, totalPublishedVotes] = await Promise.all([
    electionIds.length > 0
      ? prisma.candidate.count({ where: { electionId: { in: electionIds } } })
      : Promise.resolve(0),
    publishedIds.length > 0
      ? prisma.ballot.count({ where: { electionId: { in: publishedIds } } })
      : Promise.resolve(0),
  ]);

  const completedElections = elections.filter((e) => e.status === 'completed').length;

  return {
    summary: {
      totalElections: elections.length,
      completedElections,
      publishedElections: publishedIds.length,
      totalVotes: totalPublishedVotes,
      totalCandidates,
    },
    elections: elections.map((e) => ({ ...e, _id: e.id })),
  };
}

/**
 * Returns published candidate-wise tallies for a finalized election,
 * or a safe unpublished status response if the election is not finalized yet.
 */
async function getElectionResults(electionId) {
  const election = await prisma.election.findUnique({
    where: { id: electionId },
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      startDate: true,
      endDate: true,
      resultsPublished: true,
      resultsPublishedAt: true,
    },
  });

  if (!election || election.status === 'draft') {
    throw createError(404, 'Election not found');
  }

  const electionWithAlias = { ...election, _id: election.id };

  if (election.status !== 'completed' || !election.resultsPublished) {
    return {
      published: false,
      election: electionWithAlias,
      message:
        election.status === 'completed'
          ? 'This election has ended, but results have not been verified and published by an administrator yet.'
          : `Results are not available while the election is "${election.status}".`,
      totalVotes: null,
      candidates: [],
      winners: [],
      isTie: false,
    };
  }

  const [candidates, tallies] = await Promise.all([
    prisma.candidate.findMany({
      where: { electionId },
      select: {
        id: true,
        name: true,
        partyOrAffiliation: true,
        description: true,
        profileImage: true,
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.ballot.groupBy({
      by: ['candidateId'],
      where: { electionId },
      _count: { _all: true },
    }),
  ]);

  const voteMap = new Map(tallies.map((t) => [t.candidateId, t._count._all]));
  const totalVotes = tallies.reduce((sum, t) => sum + t._count._all, 0);

  const candidateResults = candidates
    .map((c) => {
      const votes = voteMap.get(c.id) || 0;
      const percentage = totalVotes > 0 ? Number(((votes / totalVotes) * 100).toFixed(1)) : 0;
      return {
        candidateId: c.id,
        name: c.name,
        partyOrAffiliation: c.partyOrAffiliation || 'Independent',
        description: c.description || '',
        votes,
        percentage,
      };
    })
    .sort((a, b) => b.votes - a.votes);

  const maxVotes = candidateResults.reduce((max, c) => Math.max(max, c.votes), 0);
  const winners =
    maxVotes > 0 ? candidateResults.filter((c) => c.votes === maxVotes) : [];
  const isTie = winners.length > 1;

  return {
    published: true,
    election: electionWithAlias,
    totalVotes,
    candidates: candidateResults,
    winners,
    isTie,
  };
}

module.exports = {
  verifyBallotChain,
  finalizeElectionResults,
  getResultsSummary,
  getElectionResults,
};
