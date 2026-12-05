const Election = require('../models/Election');
const Candidate = require('../models/Candidate');
const { recordAuditEvent } = require('./auditService');

const MUTABLE_ELECTION_STATUSES = ['draft', 'scheduled'];

function createError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function ensureElectionAllowsCandidateChanges(electionId) {
  const election = await Election.findById(electionId);
  if (!election) {
    throw createError(404, 'Election not found');
  }

  if (!MUTABLE_ELECTION_STATUSES.includes(election.status)) {
    throw createError(
      400,
      `Candidate changes are blocked when election status is "${election.status}".`
    );
  }

  return election;
}

async function addCandidate(electionId, data, adminId) {
  await ensureElectionAllowsCandidateChanges(electionId);

  const duplicate = await Candidate.findOne({
    electionId,
    name: { $regex: `^${escapeRegex(data.name)}$`, $options: 'i' },
  });
  if (duplicate) {
    throw createError(409, 'A candidate with this name already exists in this election');
  }

  const candidate = await Candidate.create({
    electionId,
    name: data.name,
    description: data.description || '',
    partyOrAffiliation: data.partyOrAffiliation || 'Independent',
    profileImage: data.profileImage || null,
  });

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'CANDIDATE_ADDED',
    entityType: 'Candidate',
    entityId: candidate._id,
    status: 'success',
    details: { electionId: electionId.toString(), name: candidate.name },
  });

  return candidate;
}

async function listCandidatesByElection(electionId) {
  const election = await Election.findById(electionId).lean();
  if (!election) {
    throw createError(404, 'Election not found');
  }

  return Candidate.find({ electionId }).sort({ createdAt: 1 }).lean();
}

async function updateCandidate(candidateId, updates, adminId) {
  const candidate = await Candidate.findById(candidateId);
  if (!candidate) {
    throw createError(404, 'Candidate not found');
  }

  await ensureElectionAllowsCandidateChanges(candidate.electionId);

  if (updates.name && updates.name.toLowerCase() !== candidate.name.toLowerCase()) {
    const duplicate = await Candidate.findOne({
      electionId: candidate.electionId,
      _id: { $ne: candidate._id },
      name: { $regex: `^${escapeRegex(updates.name)}$`, $options: 'i' },
    });
    if (duplicate) {
      throw createError(409, 'Another candidate with this name already exists in this election');
    }
  }

  if (updates.name !== undefined) candidate.name = updates.name;
  if (updates.description !== undefined) candidate.description = updates.description;
  if (updates.partyOrAffiliation !== undefined) {
    candidate.partyOrAffiliation = updates.partyOrAffiliation || 'Independent';
  }
  if (updates.profileImage !== undefined) candidate.profileImage = updates.profileImage;

  await candidate.save();

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'CANDIDATE_UPDATED',
    entityType: 'Candidate',
    entityId: candidate._id,
    status: 'success',
    details: { electionId: candidate.electionId.toString(), name: candidate.name },
  });

  return candidate;
}

async function deleteCandidate(candidateId, adminId) {
  const candidate = await Candidate.findById(candidateId);
  if (!candidate) {
    throw createError(404, 'Candidate not found');
  }

  await ensureElectionAllowsCandidateChanges(candidate.electionId);

  await candidate.deleteOne();

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'CANDIDATE_DELETED',
    entityType: 'Candidate',
    entityId: candidate._id,
    status: 'success',
    details: { electionId: candidate.electionId.toString(), name: candidate.name },
  });

  return candidate;
}

module.exports = {
  addCandidate,
  listCandidatesByElection,
  updateCandidate,
  deleteCandidate,
};

