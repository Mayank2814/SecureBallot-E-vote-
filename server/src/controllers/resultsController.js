const resultsService = require('../services/resultsService');
const { isValidObjectId } = require('../utils/objectId');

async function getSummary(req, res, next) {
  try {
    const data = await resultsService.getResultsSummary();
    return res.status(200).json({
      success: true,
      ...data,
    });
  } catch (error) {
    return next(error);
  }
}

async function getElectionResults(req, res, next) {
  try {
    if (!isValidObjectId(req.params.electionId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid election ID format',
      });
    }

    const result = await resultsService.getElectionResults(req.params.electionId);
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getSummary,
  getElectionResults,
};

