const candidateService = require('../services/candidateService');
const { isValidObjectId } = require('../utils/objectId');
const { updateCandidateSchema } = require('../validators/candidateValidator');

async function updateCandidate(req, res, next) {
  try {
    if (!isValidObjectId(req.params.candidateId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid candidate ID format',
      });
    }

    const parsed = updateCandidateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid candidate update data',
      });
    }

    const candidate = await candidateService.updateCandidate(
      req.params.candidateId,
      parsed.data,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message: 'Candidate updated successfully',
      candidate,
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteCandidate(req, res, next) {
  try {
    if (!isValidObjectId(req.params.candidateId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid candidate ID format',
      });
    }

    await candidateService.deleteCandidate(req.params.candidateId, req.user.id);

    return res.status(200).json({
      success: true,
      message: 'Candidate deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  updateCandidate,
  deleteCandidate,
};

