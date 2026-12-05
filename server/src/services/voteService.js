const crypto = require('crypto');
const mongoose = require('mongoose');
const Election = require('../models/Election');
const Candidate = require('../models/Candidate');
const VoterEligibility = require('../models/VoterEligibility');
const VoterParticipation = require('../models/VoterParticipation');
const Ballot = require('../models/Ballot');
const ElectionCounter = require('../models/ElectionCounter');
const {
  GENESIS_HASH,
  HASH_VERSION,
  computeBallotHash,
  isValidSha256Hex,
} = require('../utils/hashChain');

const MAX_TX_RETRIES = 3;

function createError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function isTransientTxError(err) {
  if (!err) return false;
  if (err.code === 112) return true; // WriteConflict
  if (typeof err.hasErrorLabel === 'function') {
    return (
      err.hasErrorLabel('TransientTransactionError') ||
      err.hasErrorLabel('UnknownTransactionCommitResult')
    );
  }
  return false;
}

/**
 * Atomically records voter participation and an anonymous ballot inside a MongoDB transaction.
 * Retries transient transaction conflicts up to MAX_TX_RETRIES times.
 */
async function submitVote(voterId, electionId, candidateId, hooks = {}) {
  for (let attempt = 1; attempt <= MAX_TX_RETRIES; attempt += 1) {
    const session = await mongoose.startSession();
    try {
      session.startTransaction();

      const election = await Election.findById(electionId).session(session);
      if (!election) {
        throw createError(404, 'Election not found');
      }

      if (election.status !== 'active') {
        throw createError(
          400,
          `This election is not accepting votes (current status: ${election.status}).`
        );
      }

      const now = new Date();
      if (now < election.startDate) {
        throw createError(400, 'Voting has not started for this election yet.');
      }
      if (now > election.endDate) {
        throw createError(400, 'The voting period for this election has ended.');
      }

      const eligibility = await VoterEligibility.findOne({
        electionId,
        voterId,
      }).session(session);

      if (!eligibility || eligibility.eligibilityStatus !== 'eligible') {
        throw createError(403, 'You are not eligible to vote in this election.');
      }

      const candidate = await Candidate.findById(candidateId).session(session);
      if (!candidate) {
        throw createError(404, 'Selected candidate not found.');
      }
      if (candidate.electionId.toString() !== electionId.toString()) {
        throw createError(400, 'Selected candidate does not belong to this election.');
      }

      const existingParticipation = await VoterParticipation.findOne({
        electionId,
        voterId,
      }).session(session);

      if (existingParticipation && existingParticipation.hasVoted) {
        throw createError(409, 'You have already submitted a ballot for this election.');
      }

      const submittedAt = new Date();

      if (existingParticipation) {
        existingParticipation.hasVoted = true;
        existingParticipation.submittedAt = submittedAt;
        await existingParticipation.save({ session });
      } else {
        await VoterParticipation.create(
          [
            {
              electionId,
              voterId,
              hasVoted: true,
              submittedAt,
            },
          ],
          { session }
        );
      }

      // Optional test hook to simulate a database failure mid-transaction
      if (typeof hooks.beforeBallotInsert === 'function') {
        await hooks.beforeBallotInsert(session);
      }

      const counter = await ElectionCounter.findOneAndUpdate(
        { electionId },
        { $inc: { lastSequence: 1 } },
        { upsert: true, returnDocument: 'after', session }
      );

      const sequenceNumber = counter.lastSequence;
      let previousHash = GENESIS_HASH;

      if (sequenceNumber > 1) {
        const previousBallot = await Ballot.findOne({
          electionId,
          sequenceNumber: sequenceNumber - 1,
        })
          .select('recordHash hashVersion')
          .session(session);

        if (!previousBallot) {
          throw createError(
            409,
            `Cannot append ballot #${sequenceNumber}: preceding ballot #${sequenceNumber - 1} is missing.`
          );
        }

        if (
          previousBallot.hashVersion !== HASH_VERSION ||
          !isValidSha256Hex(previousBallot.recordHash)
        ) {
          throw createError(
            409,
            'Election contains unmigrated placeholder ballot records; migrate or reinitialize before appending SHA256-v1 ballots.'
          );
        }

        previousHash = previousBallot.recordHash;
      }

      const recordHash = computeBallotHash({
        electionId: electionId.toString(),
        sequenceNumber,
        candidateId: candidateId.toString(),
        previousHash,
        hashVersion: HASH_VERSION,
      });

      await Ballot.create(
        [
          {
            electionId,
            candidateId,
            sequenceNumber,
            previousHash,
            recordHash,
            hashVersion: HASH_VERSION,
          },
        ],
        { session }
      );

      await session.commitTransaction();

      // Non-sensitive confirmation reference (not linked to Ballot._id or candidateId)
      const receiptRef = `SB-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

      return {
        electionId: election._id.toString(),
        electionTitle: election.title,
        submittedAt,
        receiptRef,
      };
    } catch (error) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }

      if (error && error.code === 11000) {
        throw createError(409, 'You have already submitted a ballot for this election.');
      }

      if (isTransientTxError(error) && attempt < MAX_TX_RETRIES) {
        continue;
      }

      throw error;
    } finally {
      await session.endSession();
    }
  }

  throw createError(503, 'Unable to complete vote submission due to high contention. Please retry.');
}

module.exports = {
  submitVote,
};

