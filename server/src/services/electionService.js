const Election = require('../models/Election');
const Candidate = require('../models/Candidate');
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

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function createElection(data, adminId) {
  const election = await Election.create({
    title: data.title,
    description: data.description,
    startDate: data.startDate,
    endDate: data.endDate,
    status: 'draft',
    createdBy: adminId,
  });

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'ELECTION_CREATED',
    entityType: 'Election',
    entityId: election._id,
    status: 'success',
    details: { title: election.title, status: election.status },
  });

  return election;
}

async function listElections({ page = 1, limit = 10, search = '', status = '', sort = 'newest' }) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10));

  const query = {};
  if (search && search.trim()) {
    query.title = { $regex: escapeRegex(search.trim()), $options: 'i' };
  }
  if (status && status !== 'all') {
    query.status = status;
  }

  const sortOrder = sort === 'oldest' ? { createdAt: 1 } : { createdAt: -1 };

  const [elections, total] = await Promise.all([
    Election.find(query)
      .sort(sortOrder)
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .populate('createdBy', 'fullName role')
      .lean(),
    Election.countDocuments(query),
  ]);

  const electionIds = elections.map((e) => e._id);
  const candidateCounts = await Candidate.aggregate([
    { $match: { electionId: { $in: electionIds } } },
    { $group: { _id: '$electionId', count: { $sum: 1 } } },
  ]);

  const countMap = new Map(candidateCounts.map((c) => [c._id.toString(), c.count]));
  const enriched = elections.map((e) => ({
    ...e,
    candidatesCount: countMap.get(e._id.toString()) || 0,
  }));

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
  const election = await Election.findById(id)
    .populate('createdBy', 'fullName role')
    .lean();

  if (!election) {
    throw createError(404, 'Election not found');
  }

  const candidates = await Candidate.find({ electionId: id })
    .sort({ createdAt: 1 })
    .lean();

  return {
    ...election,
    candidates,
  };
}

async function updateElection(id, updates, adminId) {
  const election = await Election.findById(id);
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

  if (updates.title !== undefined) election.title = updates.title;
  if (updates.description !== undefined) election.description = updates.description;
  if (updates.startDate !== undefined) election.startDate = updates.startDate;
  if (updates.endDate !== undefined) election.endDate = updates.endDate;

  await election.save();

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'ELECTION_UPDATED',
    entityType: 'Election',
    entityId: election._id,
    status: 'success',
    details: { title: election.title, status: election.status },
  });

  return election;
}

async function transitionElectionStatus(id, nextStatus, adminId) {
  const election = await Election.findById(id);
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

  election.status = nextStatus;
  await election.save();

  await recordAuditEvent({
    actorId: adminId,
    eventType: 'admin',
    action: 'ELECTION_STATUS_CHANGED',
    entityType: 'Election',
    entityId: election._id,
    status: 'success',
    details: { from: currentStatus, to: nextStatus },
  });

  return election;
}

module.exports = {
  ALLOWED_TRANSITIONS,
  createElection,
  listElections,
  getElectionById,
  updateElection,
  transitionElectionStatus,
};

