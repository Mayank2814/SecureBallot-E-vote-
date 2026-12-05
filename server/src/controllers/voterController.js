const voterService = require('../services/voterService');
const { isValidObjectId } = require('../utils/objectId');
const { listQuerySchema } = require('../validators/queryValidator');

async function getDashboard(req, res, next) {
  try {
    const data = await voterService.getVoterDashboard(req.user.id);
    return res.status(200).json({
      success: true,
      data,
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
    const result = await voterService.listEligibleElections(req.user.id, {
      page,
      limit,
      search,
      status,
      sort: sort || 'asc',
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return next(error);
  }
}

async function getElectionDetails(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid election ID format',
      });
    }

    const details = await voterService.getEligibleElectionDetails(
      req.user.id,
      req.params.id
    );

    return res.status(200).json({
      success: true,
      ...details,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getDashboard,
  listElections,
  getElectionDetails,
};

