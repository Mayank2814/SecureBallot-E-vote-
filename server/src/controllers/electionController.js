const electionService = require('../services/electionService');
const candidateService = require('../services/candidateService');
const integrityService = require('../services/integrityService');
const eligibilityService = require('../services/eligibilityService');
const resultsService = require('../services/resultsService');
const { recordAuditEvent } = require('../services/auditService');
const { isValidObjectId } = require('../utils/objectId');
const {
  createElectionSchema,
  updateElectionSchema,
  transitionStatusSchema,
  ELECTION_STATUSES,
} = require('../validators/electionValidator');
const { createCandidateSchema } = require('../validators/candidateValidator');
const { listQuerySchema } = require('../validators/queryValidator');

async function createElection(req, res, next) {
  try {
    const parsed = createElectionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid election data',
      });
    }

    const election = await electionService.createElection(parsed.data, req.user.id);
    return res.status(201).json({
      success: true,
      message: 'Election created as draft',
      election,
    });
  } catch (error) {
    return next(error);
  }
}

async function listElections(req, res, next) {
  try {
    const parsedQuery = listQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      return res.status(400).json({
        success: false,
        message: parsedQuery.error.issues[0]?.message || 'Invalid query parameters',
      });
    }

    const { page, limit, search, status, sort } = parsedQuery.data;
    if (status && status !== 'all' && !ELECTION_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status filter',
      });
    }

    const result = await electionService.listElections({
      page,
      limit,
      search,
      status,
      sort: sort || 'newest',
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return next(error);
  }
}

async function getElectionById(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid election ID format',
      });
    }

    const election = await electionService.getElectionById(req.params.id);
    return res.status(200).json({
      success: true,
      election,
    });
  } catch (error) {
    return next(error);
  }
}

async function updateElection(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid election ID format',
      });
    }

    const parsed = updateElectionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid election update data',
      });
    }

    const election = await electionService.updateElection(
      req.params.id,
      parsed.data,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message: 'Election updated successfully',
      election,
    });
  } catch (error) {
    return next(error);
  }
}

async function transitionElectionStatus(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid election ID format',
      });
    }

    const parsed = transitionStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid status transition request',
      });
    }

    const election = await electionService.transitionElectionStatus(
      req.params.id,
      parsed.data.status,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message: `Election status updated to ${election.status}`,
      election,
    });
  } catch (error) {
    return next(error);
  }
}

async function addCandidateToElection(req, res, next) {
  try {
    if (!isValidObjectId(req.params.electionId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid election ID format',
      });
    }

    const parsed = createCandidateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid candidate data',
      });
    }

    const candidate = await candidateService.addCandidate(
      req.params.electionId,
      parsed.data,
      req.user.id
    );

    return res.status(201).json({
      success: true,
      message: 'Candidate added successfully',
      candidate,
    });
  } catch (error) {
    return next(error);
  }
}

async function listCandidatesByElection(req, res, next) {
  try {
    if (!isValidObjectId(req.params.electionId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid election ID format',
      });
    }

    const candidates = await candidateService.listCandidatesByElection(req.params.electionId);
    return res.status(200).json({
      success: true,
      candidates,
    });
  } catch (error) {
    return next(error);
  }
}

async function exportElectionBallots(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid election ID format',
      });
    }

    const exportPayload = await integrityService.exportElectionBallots(req.params.id);
    await recordAuditEvent({
      actorId: req.user.id,
      eventType: 'integrity',
      action: 'BALLOT_EXPORTED',
      entityType: 'Ballot',
      entityId: req.params.id,
      status: 'success',
      details: { ballotCount: exportPayload.ballotCount },
    });
    return res.status(200).json(exportPayload);
  } catch (error) {
    return next(error);
  }
}

async function listElectionEligibility(req, res, next) {
  try {
    if (!isValidObjectId(req.params.electionId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid election ID format',
      });
    }

    const voters = await eligibilityService.listElectionEligibility(req.params.electionId);
    return res.status(200).json({
      success: true,
      voters,
    });
  } catch (error) {
    return next(error);
  }
}

async function setVoterEligibility(req, res, next) {
  try {
    if (!isValidObjectId(req.params.electionId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid election ID format',
      });
    }

    const { voterId, eligibilityStatus } = req.body || {};
    if (!isValidObjectId(voterId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid voterId format',
      });
    }

    if (!['eligible', 'ineligible', 'revoked', 'pending'].includes(eligibilityStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid eligibilityStatus',
      });
    }

    const record = await eligibilityService.setVoterEligibility(
      req.params.electionId,
      voterId,
      eligibilityStatus,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message: `Voter eligibility updated to ${eligibilityStatus}`,
      eligibility: record,
    });
  } catch (error) {
    return next(error);
  }
}

async function finalizeElectionResults(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid election ID format',
      });
    }

    const { election, alreadyPublished } = await resultsService.finalizeElectionResults(
      req.params.id,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message: alreadyPublished
        ? 'Results were already verified and published.'
        : 'Ballot integrity verified and official results published.',
      election,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createElection,
  listElections,
  getElectionById,
  updateElection,
  transitionElectionStatus,
  addCandidateToElection,
  listCandidatesByElection,
  exportElectionBallots,
  listElectionEligibility,
  setVoterEligibility,
  finalizeElectionResults,
};

