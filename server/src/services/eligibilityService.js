const { prisma } = require('../config/prisma');
const { recordAuditEvent } = require('./auditService');

function createError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Lists all active voter accounts alongside their eligibility status for a given election.
 */
async function listElectionEligibility(electionId) {
  const election = await prisma.election.findUnique({
    where: { id: electionId },
    select: { id: true, title: true, status: true },
  });
  if (!election) {
    throw createError(404, 'Election not found');
  }

  const [voters, eligibilityDocs] = await Promise.all([
    prisma.user.findMany({
      where: { role: 'voter', accountStatus: 'active' },
      select: { id: true, fullName: true, email: true, accountStatus: true },
      orderBy: { fullName: 'asc' },
    }),
    prisma.voterEligibility.findMany({
      where: { electionId },
      select: { voterId: true, eligibilityStatus: true, verifiedAt: true },
    }),
  ]);

  const eligibilityMap = new Map(eligibilityDocs.map((doc) => [doc.voterId, doc]));

  return voters.map((voter) => {
    const record = eligibilityMap.get(voter.id);
    return {
      voterId: voter.id,
      fullName: voter.fullName,
      email: voter.email,
      eligibilityStatus: record?.eligibilityStatus || 'not_assigned',
      verifiedAt: record?.verifiedAt || null,
    };
  });
}

/**
 * Sets or updates a voter's eligibility status for an election and logs an audit event.
 */
async function setVoterEligibility(electionId, voterId, eligibilityStatus, adminId) {
  const [election, voter] = await Promise.all([
    prisma.election.findUnique({
      where: { id: electionId },
      select: { id: true, status: true },
    }),
    prisma.user.findUnique({
      where: { id: voterId },
      select: { id: true, role: true, accountStatus: true },
    }),
  ]);

  if (!election) {
    throw createError(404, 'Election not found');
  }
  if (!voter || voter.role !== 'voter') {
    throw createError(404, 'Voter account not found');
  }

  const record = await prisma.voterEligibility.upsert({
    where: {
      electionId_voterId: { electionId, voterId },
    },
    update: {
      eligibilityStatus,
      verifiedAt: eligibilityStatus === 'eligible' ? new Date() : null,
    },
    create: {
      electionId,
      voterId,
      eligibilityStatus,
      verifiedAt: eligibilityStatus === 'eligible' ? new Date() : null,
    },
  });

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'VOTER_ELIGIBILITY_UPDATED',
    entityType: 'VoterEligibility',
    entityId: electionId,
    status: 'success',
    details: { voterId, eligibilityStatus },
  });

  return record;
}

module.exports = {
  listElectionEligibility,
  setVoterEligibility,
};
