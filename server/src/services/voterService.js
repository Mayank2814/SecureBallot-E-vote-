const Election = require('../models/Election');
const Candidate = require('../models/Candidate');
const User = require('../models/User');
const VoterEligibility = require('../models/VoterEligibility');
const VoterParticipation = require('../models/VoterParticipation');

const DISCOVERABLE_STATUSES = ['scheduled', 'active', 'completed'];

function createError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Returns the authenticated voter's safe profile and MongoDB-aggregated election counts.
 */
async function getVoterDashboard(voterId) {
  const [profile, eligibilityDocs] = await Promise.all([
    User.findById(voterId).select('fullName email role accountStatus createdAt').lean(),
    VoterEligibility.find({ voterId, eligibilityStatus: 'eligible' })
      .select('electionId')
      .lean(),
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
    Election.aggregate([
      {
        $match: {
          _id: { $in: eligibleIds },
          status: { $in: DISCOVERABLE_STATUSES },
        },
      },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    VoterParticipation.countDocuments({
      voterId,
      electionId: { $in: eligibleIds },
      hasVoted: true,
    }),
  ]);

  const counts = { scheduled: 0, active: 0, completed: 0 };
  let eligibleElections = 0;

  for (const row of statusCounts) {
    if (Object.prototype.hasOwnProperty.call(counts, row._id)) {
      counts[row._id] = row.count;
      eligibleElections += row.count;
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

  const eligibilityDocs = await VoterEligibility.find({
    voterId,
    eligibilityStatus: 'eligible',
  })
    .select('electionId verifiedAt')
    .lean();

  const eligibleIds = eligibilityDocs.map((doc) => doc.electionId);
  if (eligibleIds.length === 0) {
    return {
      elections: [],
      pagination: { total: 0, page: safePage, limit: safeLimit, totalPages: 1 },
    };
  }

  const query = {
    _id: { $in: eligibleIds },
    status: { $in: DISCOVERABLE_STATUSES },
  };

  if (status && status !== 'all') {
    if (!DISCOVERABLE_STATUSES.includes(status)) {
      throw createError(400, 'Invalid election status filter');
    }
    query.status = status;
  }

  if (search && search.trim()) {
    query.title = { $regex: escapeRegex(search.trim()), $options: 'i' };
  }

  const sortOrder = sort === 'desc' ? { startDate: -1 } : { startDate: 1 };

  const [elections, total] = await Promise.all([
    Election.find(query)
      .select('title description startDate endDate status')
      .sort(sortOrder)
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
    Election.countDocuments(query),
  ]);

  const pageElectionIds = elections.map((e) => e._id);
  const participations = await VoterParticipation.find({
    voterId,
    electionId: { $in: pageElectionIds },
  })
    .select('electionId hasVoted submittedAt')
    .lean();

  const participationMap = new Map(
    participations.map((p) => [
      p.electionId.toString(),
      { hasVoted: Boolean(p.hasVoted), submittedAt: p.submittedAt || null },
    ])
  );

  const enriched = elections.map((e) => {
    const part = participationMap.get(e._id.toString()) || {
      hasVoted: false,
      submittedAt: null,
    };
    return {
      ...e,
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
  const election = await Election.findById(electionId)
    .select('title description startDate endDate status')
    .lean();

  if (!election || election.status === 'draft') {
    throw createError(404, 'Election not found');
  }

  const eligibility = await VoterEligibility.findOne({
    electionId,
    voterId,
  })
    .select('eligibilityStatus verifiedAt')
    .lean();

  if (!eligibility || eligibility.eligibilityStatus !== 'eligible') {
    throw createError(403, 'You are not eligible to view this election');
  }

  const [candidates, participation] = await Promise.all([
    Candidate.find({ electionId })
      .select('name description partyOrAffiliation profileImage')
      .sort({ createdAt: 1 })
      .lean(),
    VoterParticipation.findOne({ electionId, voterId })
      .select('hasVoted submittedAt')
      .lean(),
  ]);

  return {
    election,
    candidates,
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

