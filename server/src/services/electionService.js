const { prisma } = require('../config/prisma');
const { recordAuditEvent } = require('./auditService');

const ALLOWED_TRANSITIONS = {
  draft: ['scheduled', 'cancelled'],
  scheduled: ['active', 'cancelled'],
  active: ['completed'],
  completed: [],
  cancelled: [],
};

const EDITABLE_STATUSES = ['draft', 'scheduled'];

function createError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function withIdAlias(doc) {
  if (!doc) return doc;
  return { ...doc, _id: doc.id };
}

async function createElection(data, adminId) {
  const election = await prisma.election.create({
    data: {
      title: data.title,
      description: data.description,
      startDate: data.startDate,
      endDate: data.endDate,
      status: 'draft',
      createdBy: adminId,
    },
  });

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'ELECTION_CREATED',
    entityType: 'Election',
    entityId: election.id,
    status: 'success',
    details: { title: election.title, status: election.status },
  });

  return withIdAlias(election);
}

async function listElections({ page = 1, limit = 10, search = '', status = '', sort = 'newest' }) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10));

  const where = {};
  if (search && search.trim()) {
    where.title = { contains: search.trim() };
  }
  if (status && status !== 'all') {
    where.status = status;
  }

  const orderBy = sort === 'oldest' ? { createdAt: 'asc' } : { createdAt: 'desc' };

  const [elections, total] = await Promise.all([
    prisma.election.findMany({
      where,
      orderBy,
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
      include: {
        creator: {
          select: { id: true, fullName: true, role: true },
        },
        _count: {
          select: { candidates: true },
        },
      },
    }),
    prisma.election.count({ where }),
  ]);

  const enriched = elections.map((e) => {
    const { creator, _count, ...rest } = e;
    return {
      ...rest,
      _id: e.id,
      createdBy: creator ? { _id: creator.id, fullName: creator.fullName, role: creator.role } : null,
      candidatesCount: _count?.candidates || 0,
    };
  });

  return {
    elections: enriched,
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

async function getElectionById(id) {
  const election = await prisma.election.findUnique({
    where: { id },
    include: {
      creator: {
        select: { id: true, fullName: true, role: true },
      },
      candidates: {
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!election) {
    throw createError(404, 'Election not found');
  }

  const { creator, candidates, ...rest } = election;
  return {
    ...rest,
    _id: election.id,
    createdBy: creator ? { _id: creator.id, fullName: creator.fullName, role: creator.role } : null,
    candidates: candidates.map(withIdAlias),
  };
}

async function updateElection(id, updates, adminId) {
  const election = await prisma.election.findUnique({ where: { id } });
  if (!election) {
    throw createError(404, 'Election not found');
  }

  if (!EDITABLE_STATUSES.includes(election.status)) {
    throw createError(
      400,
      `Cannot edit an election with status "${election.status}". Only draft or scheduled elections can be edited.`
    );
  }

  const nextStart = updates.startDate ?? election.startDate;
  const nextEnd = updates.endDate ?? election.endDate;

  if (nextEnd <= nextStart) {
    throw createError(400, 'End date must be strictly after start date');
  }

  const dataToUpdate = {};
  if (updates.title !== undefined) dataToUpdate.title = updates.title;
  if (updates.description !== undefined) dataToUpdate.description = updates.description;
  if (updates.startDate !== undefined) dataToUpdate.startDate = updates.startDate;
  if (updates.endDate !== undefined) dataToUpdate.endDate = updates.endDate;

  const updated = await prisma.election.update({
    where: { id },
    data: dataToUpdate,
  });

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'ELECTION_UPDATED',
    entityType: 'Election',
    entityId: updated.id,
    status: 'success',
    details: { title: updated.title, status: updated.status },
  });

  return withIdAlias(updated);
}

async function transitionElectionStatus(id, nextStatus, adminId) {
  const election = await prisma.election.findUnique({ where: { id } });
  if (!election) {
    throw createError(404, 'Election not found');
  }

  const currentStatus = election.status;
  const allowedNext = ALLOWED_TRANSITIONS[currentStatus] || [];

  if (!allowedNext.includes(nextStatus)) {
    throw createError(
      400,
      `Invalid status transition from "${currentStatus}" to "${nextStatus}".`
    );
  }

  if (nextStatus === 'active') {
    const now = new Date();
    if (election.endDate <= election.startDate) {
      throw createError(400, 'Cannot activate election: endDate must be after startDate.');
    }
    if (election.endDate <= now) {
      throw createError(400, 'Cannot activate election: endDate is already in the past.');
    }
  }

  const updated = await prisma.election.update({
    where: { id },
    data: { status: nextStatus },
  });

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'ELECTION_STATUS_CHANGED',
    entityType: 'Election',
    entityId: updated.id,
    status: 'success',
    details: { from: currentStatus, to: nextStatus },
  });

  return withIdAlias(updated);
}

module.exports = {
  ALLOWED_TRANSITIONS,
  createElection,
  listElections,
  getElectionById,
  updateElection,
  transitionElectionStatus,
};
