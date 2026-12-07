const { prisma } = require('../config/prisma');

const DISCOVERABLE_STATUSES = ['scheduled', 'active', 'completed'];

function createError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Returns the authenticated voter's safe profile and MySQL-aggregated election counts.
 */
async function getVoterDashboard(voterId) {
  const [profile, eligibilityDocs] = await Promise.all([
    prisma.user.findUnique({
      where: { id: voterId },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        accountStatus: true,
        createdAt: true,
      },
    }),
    prisma.voterEligibility.findMany({
      where: { voterId, eligibilityStatus: 'eligible' },
      select: { electionId: true },
    }),
  ]);

  if (!profile) {
    throw createError(404, 'Voter profile not found');
  }

  const eligibleIds = eligibilityDocs.map((doc) => doc.electionId);

  if (eligibleIds.length === 0) {
    return {
      profile,
      stats: {
        eligibleElections: 0,
        upcomingElections: 0,
        activeElections: 0,
        completedElections: 0,
        participatedElections: 0,
      },
    };
  }

  const [statusCounts, participatedElections] = await Promise.all([
    prisma.election.groupBy({
      by: ['status'],
      where: {
        id: { in: eligibleIds },
        status: { in: DISCOVERABLE_STATUSES },
      },
      _count: { _all: true },
    }),
    prisma.voterParticipation.count({
      where: {
        voterId,
        electionId: { in: eligibleIds },
        hasVoted: true,
      },
    }),
  ]);

  const counts = { scheduled: 0, active: 0, completed: 0 };
  let eligibleElections = 0;

  for (const row of statusCounts) {
    if (Object.prototype.hasOwnProperty.call(counts, row.status)) {
      counts[row.status] = row._count._all;
      eligibleElections += row._count._all;
    }
  }

  return {
    profile,
    stats: {
      eligibleElections,
      upcomingElections: counts.scheduled,
      activeElections: counts.active,
      completedElections: counts.completed,
      participatedElections,
    },
  };
}

/**
 * Lists elections the authenticated voter is eligible for, with search, status filter,
 * startDate sorting, and pagination.
 */
async function listEligibleElections(
  voterId,
  { page = 1, limit = 10, search = '', status = '', sort = 'asc' }
) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10));

  const eligibilityDocs = await prisma.voterEligibility.findMany({
    where: { voterId, eligibilityStatus: 'eligible' },
    select: { electionId: true },
  });

  const eligibleIds = eligibilityDocs.map((doc) => doc.electionId);
  if (eligibleIds.length === 0) {
    return {
      elections: [],
      pagination: { total: 0, page: safePage, limit: safeLimit, totalPages: 1 },
    };
  }

  const where = {
    id: { in: eligibleIds },
    status: { in: DISCOVERABLE_STATUSES },
  };

  if (status && status !== 'all') {
    if (!DISCOVERABLE_STATUSES.includes(status)) {
      throw createError(400, 'Invalid election status filter');
    }
    where.status = status;
  }

  if (search && search.trim()) {
    where.title = { contains: search.trim() };
  }

  const orderBy = sort === 'desc' ? { startDate: 'desc' } : { startDate: 'asc' };

  const [elections, total] = await Promise.all([
    prisma.election.findMany({
      where,
      select: {
        id: true,
        title: true,
        description: true,
        startDate: true,
        endDate: true,
        status: true,
      },
      orderBy,
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    prisma.election.count({ where }),
  ]);

  const pageElectionIds = elections.map((e) => e.id);
  const participations = await prisma.voterParticipation.findMany({
    where: {
      voterId,
      electionId: { in: pageElectionIds },
    },
    select: { electionId: true, hasVoted: true, submittedAt: true },
  });

  const participationMap = new Map(
    participations.map((p) => [
      p.electionId,
      { hasVoted: Boolean(p.hasVoted), submittedAt: p.submittedAt || null },
    ])
  );

  const enriched = elections.map((e) => {
    const part = participationMap.get(e.id) || {
      hasVoted: false,
      submittedAt: null,
    };
    return {
      ...e,
      _id: e.id,
      eligibilityStatus: 'eligible',
      hasVoted: part.hasVoted,
      submittedAt: part.submittedAt,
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

/**
 * Returns public election details, candidates, and the authenticated voter's
 * eligibility and participation status (without exposing ballot selections or other voters).
 */
async function getEligibleElectionDetails(voterId, electionId) {
  const election = await prisma.election.findUnique({
    where: { id: electionId },
    select: {
      id: true,
      title: true,
      description: true,
      startDate: true,
      endDate: true,
      status: true,
    },
  });

  if (!election || election.status === 'draft') {
    throw createError(404, 'Election not found');
  }

  const eligibility = await prisma.voterEligibility.findUnique({
    where: {
      electionId_voterId: { electionId, voterId },
    },
    select: { eligibilityStatus: true, verifiedAt: true },
  });

  if (!eligibility || eligibility.eligibilityStatus !== 'eligible') {
    throw createError(403, 'You are not eligible to view this election');
  }

  const [candidates, participation] = await Promise.all([
    prisma.candidate.findMany({
      where: { electionId },
      select: {
        id: true,
        name: true,
        description: true,
        partyOrAffiliation: true,
        profileImage: true,
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.voterParticipation.findUnique({
      where: {
        electionId_voterId: { electionId, voterId },
      },
      select: { hasVoted: true, submittedAt: true },
    }),
  ]);

  return {
    election: { ...election, _id: election.id },
    candidates: candidates.map((c) => ({ ...c, _id: c.id })),
    eligibility: {
      status: eligibility.eligibilityStatus,
      verifiedAt: eligibility.verifiedAt || null,
    },
    participation: {
      hasVoted: Boolean(participation?.hasVoted),
      submittedAt: participation?.submittedAt || null,
    },
  };
}

module.exports = {
  getVoterDashboard,
  listEligibleElections,
  getEligibleElectionDetails,
};
