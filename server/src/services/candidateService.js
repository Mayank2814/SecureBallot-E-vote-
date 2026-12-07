const { prisma } = require('../config/prisma');
const { recordAuditEvent } = require('./auditService');

const MUTABLE_ELECTION_STATUSES = ['draft', 'scheduled'];

function createError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function withIdAlias(doc) {
  if (!doc) return doc;
  return { ...doc, _id: doc.id };
}

async function ensureElectionAllowsCandidateChanges(electionId) {
  const election = await prisma.election.findUnique({ where: { id: electionId } });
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

  const existing = await prisma.candidate.findMany({
    where: { electionId },
    select: { name: true },
  });
  const lowerName = data.name.toLowerCase();
  if (existing.some((c) => c.name.toLowerCase() === lowerName)) {
    throw createError(409, 'A candidate with this name already exists in this election');
  }

  const candidate = await prisma.candidate.create({
    data: {
      electionId,
      name: data.name,
      description: data.description || '',
      partyOrAffiliation: data.partyOrAffiliation || 'Independent',
      profileImage: data.profileImage || null,
    },
  });

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'CANDIDATE_ADDED',
    entityType: 'Candidate',
    entityId: candidate.id,
    status: 'success',
    details: { electionId, name: candidate.name },
  });

  return withIdAlias(candidate);
}

async function listCandidatesByElection(electionId) {
  const election = await prisma.election.findUnique({
    where: { id: electionId },
    select: { id: true },
  });
  if (!election) {
    throw createError(404, 'Election not found');
  }

  const candidates = await prisma.candidate.findMany({
    where: { electionId },
    orderBy: { createdAt: 'asc' },
  });
  return candidates.map(withIdAlias);
}

async function updateCandidate(candidateId, updates, adminId) {
  const candidate = await prisma.candidate.findUnique({ where: { id: candidateId } });
  if (!candidate) {
    throw createError(404, 'Candidate not found');
  }

  await ensureElectionAllowsCandidateChanges(candidate.electionId);

  if (updates.name && updates.name.toLowerCase() !== candidate.name.toLowerCase()) {
    const others = await prisma.candidate.findMany({
      where: { electionId: candidate.electionId, id: { not: candidate.id } },
      select: { name: true },
    });
    const lowerName = updates.name.toLowerCase();
    if (others.some((c) => c.name.toLowerCase() === lowerName)) {
      throw createError(409, 'Another candidate with this name already exists in this election');
    }
  }

  const dataToUpdate = {};
  if (updates.name !== undefined) dataToUpdate.name = updates.name;
  if (updates.description !== undefined) dataToUpdate.description = updates.description;
  if (updates.partyOrAffiliation !== undefined) {
    dataToUpdate.partyOrAffiliation = updates.partyOrAffiliation || 'Independent';
  }
  if (updates.profileImage !== undefined) dataToUpdate.profileImage = updates.profileImage;

  const updated = await prisma.candidate.update({
    where: { id: candidateId },
    data: dataToUpdate,
  });

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'CANDIDATE_UPDATED',
    entityType: 'Candidate',
    entityId: updated.id,
    status: 'success',
    details: { electionId: updated.electionId, name: updated.name },
  });

  return withIdAlias(updated);
}

async function deleteCandidate(candidateId, adminId) {
  const candidate = await prisma.candidate.findUnique({ where: { id: candidateId } });
  if (!candidate) {
    throw createError(404, 'Candidate not found');
  }

  await ensureElectionAllowsCandidateChanges(candidate.electionId);

  await prisma.candidate.delete({ where: { id: candidateId } });

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'CANDIDATE_DELETED',
    entityType: 'Candidate',
    entityId: candidate.id,
    status: 'success',
    details: { electionId: candidate.electionId, name: candidate.name },
  });

  return withIdAlias(candidate);
}

module.exports = {
  addCandidate,
  listCandidatesByElection,
  updateCandidate,
  deleteCandidate,
};
