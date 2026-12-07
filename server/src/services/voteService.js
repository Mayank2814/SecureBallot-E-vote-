const crypto = require('crypto');
const { prisma } = require('../config/prisma');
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

/**
 * Atomically records voter participation and an anonymous SHA256-v1 ballot
 * inside a Prisma MySQL InnoDB transaction.
 */
async function submitVote(voterId, electionId, candidateId, hooks = {}) {
  for (let attempt = 1; attempt <= MAX_TX_RETRIES; attempt += 1) {
    try {
      const result = await prisma.$transaction(async (tx) => {
        const election = await tx.election.findUnique({ where: { id: electionId } });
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

        const eligibility = await tx.voterEligibility.findUnique({
          where: {
            electionId_voterId: { electionId, voterId },
          },
        });

        if (!eligibility || eligibility.eligibilityStatus !== 'eligible') {
          throw createError(403, 'You are not eligible to vote in this election.');
        }

        const candidate = await tx.candidate.findUnique({ where: { id: candidateId } });
        if (!candidate) {
          throw createError(404, 'Selected candidate not found.');
        }
        if (candidate.electionId !== electionId) {
          throw createError(400, 'Selected candidate does not belong to this election.');
        }

        const existingParticipation = await tx.voterParticipation.findUnique({
          where: {
            electionId_voterId: { electionId, voterId },
          },
        });

        if (existingParticipation && existingParticipation.hasVoted) {
          throw createError(409, 'You have already submitted a ballot for this election.');
        }

        const submittedAt = new Date();

        if (existingParticipation) {
          await tx.voterParticipation.update({
            where: { id: existingParticipation.id },
            data: { hasVoted: true, submittedAt },
          });
        } else {
          await tx.voterParticipation.create({
            data: {
              electionId,
              voterId,
              hasVoted: true,
              submittedAt,
            },
          });
        }

        if (typeof hooks.beforeBallotInsert === 'function') {
          await hooks.beforeBallotInsert(tx);
        }

        // Serialize sequence allocation & previous-hash lookup per election using InnoDB row lock
        await tx.electionCounter.upsert({
          where: { electionId },
          update: {},
          create: { electionId, lastSequence: 0 },
        });

        await tx.$queryRaw`SELECT lastSequence FROM election_counters WHERE electionId = ${electionId} FOR UPDATE`;

        const counter = await tx.electionCounter.update({
          where: { electionId },
          data: { lastSequence: { increment: 1 } },
        });

        const sequenceNumber = counter.lastSequence;
        let previousHash = GENESIS_HASH;

        if (sequenceNumber > 1) {
          const previousBallot = await tx.ballot.findUnique({
            where: {
              electionId_sequenceNumber: {
                electionId,
                sequenceNumber: sequenceNumber - 1,
              },
            },
            select: { recordHash: true, hashVersion: true },
          });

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
          electionId,
          sequenceNumber,
          candidateId,
          previousHash,
          hashVersion: HASH_VERSION,
        });

        await tx.ballot.create({
          data: {
            electionId,
            candidateId,
            sequenceNumber,
            previousHash,
            recordHash,
            hashVersion: HASH_VERSION,
          },
        });

        const receiptRef = `SB-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

        return {
          electionId: election.id,
          electionTitle: election.title,
          submittedAt,
          receiptRef,
        };
      }, { isolationLevel: 'ReadCommitted' });

      return result;
    } catch (error) {
      if (error && error.code === 'P2002') {
        throw createError(409, 'You have already submitted a ballot for this election.');
      }
      if (error && error.code === 'P2034' && attempt < MAX_TX_RETRIES) {
        continue;
      }
      throw error;
    }
  }

  throw createError(503, 'Unable to complete vote submission due to high contention. Please retry.');
}

module.exports = {
  submitVote,
};
