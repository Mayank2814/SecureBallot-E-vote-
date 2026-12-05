const Election = require('../models/Election');
const User = require('../models/User');
const VoterEligibility = require('../models/VoterEligibility');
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
  const election = await Election.findById(electionId).select('_id title status').lean();
  if (!election) {
    throw createError(404, 'Election not found');
  }

  const [voters, eligibilityDocs] = await Promise.all([
    User.find({ role: 'voter', accountStatus: 'active' })
      .select('fullName email accountStatus')
      .sort({ fullName: 1 })
      .lean(),
    VoterEligibility.find({ electionId })
      .select('voterId eligibilityStatus verifiedAt')
      .lean(),
  ]);

  const eligibilityMap = new Map(
    eligibilityDocs.map((doc) => [doc.voterId.toString(), doc])
  );

  return voters.map((voter) => {
    const record = eligibilityMap.get(voter._id.toString());
    return {
      voterId: voter._id.toString(),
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
    Election.findById(electionId).select('_id status').lean(),
    User.findById(voterId).select('_id role accountStatus').lean(),
  ]);

  if (!election) {
    throw createError(404, 'Election not found');
  }
  if (!voter || voter.role !== 'voter') {
    throw createError(404, 'Voter account not found');
  }

  const record = await VoterEligibility.findOneAndUpdate(
    { electionId, voterId },
    {
      $set: {
        eligibilityStatus,
        verifiedAt: eligibilityStatus === 'eligible' ? new Date() : null,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'VOTER_ELIGIBILITY_UPDATED',
    entityType: 'VoterEligibility',
    entityId: electionId,
    status: 'success',
    details: { voterId: voterId.toString(), eligibilityStatus },
  });

  return record;
}

module.exports = {
  listElectionEligibility,
  setVoterEligibility,
};

