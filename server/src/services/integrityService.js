const Election = require('../models/Election');
const Ballot = require('../models/Ballot');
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
  const election = await Election.findById(electionId).select('_id title status').lean();
  if (!election) {
    throw createError(404, 'Election not found');
  }

  const ballots = await Ballot.find({ electionId })
    .select('electionId sequenceNumber candidateId previousHash recordHash hashVersion -_id')
    .sort({ sequenceNumber: 1 })
    .lean();

  return {
    electionId: election._id.toString(),
    hashVersion: HASH_VERSION,
    genesisHash: GENESIS_HASH,
    exportedAt: new Date().toISOString(),
    ballotCount: ballots.length,
    ballots: ballots.map((b) => ({
      electionId: b.electionId.toString(),
      sequenceNumber: b.sequenceNumber,
      candidateId: b.candidateId.toString(),
      previousHash: b.previousHash,
      recordHash: b.recordHash,
      hashVersion: b.hashVersion,
    })),
  };
}

module.exports = {
  exportElectionBallots,
};

