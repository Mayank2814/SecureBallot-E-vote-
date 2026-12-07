const { prisma } = require('../config/prisma');
const { GENESIS_HASH, HASH_VERSION } = require('../utils/hashChain');

function createError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Exports ordered, anonymous ballot records for an election in the JSON format
 * consumed by the C++ ballot-verifier CLI. Contains zero voter identity or PII.
 */
async function exportElectionBallots(electionId) {
  const election = await prisma.election.findUnique({
    where: { id: electionId },
    select: { id: true, title: true, status: true },
  });
  if (!election) {
    throw createError(404, 'Election not found');
  }

  const ballots = await prisma.ballot.findMany({
    where: { electionId },
    select: {
      electionId: true,
      sequenceNumber: true,
      candidateId: true,
      previousHash: true,
      recordHash: true,
      hashVersion: true,
    },
    orderBy: { sequenceNumber: 'asc' },
  });

  return {
    electionId: election.id,
    hashVersion: HASH_VERSION,
    genesisHash: GENESIS_HASH,
    exportedAt: new Date().toISOString(),
    ballotCount: ballots.length,
    ballots,
  };
}

module.exports = {
  exportElectionBallots,
};
