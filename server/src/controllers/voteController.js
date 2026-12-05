const voteService = require('../services/voteService');
const { recordAuditEvent } = require('../services/auditService');
const { submitVoteSchema } = require('../validators/voteValidator');
const { isValidObjectId } = require('../utils/objectId');

/**
 * POST /api/votes/submit
 * Submits a ballot for the authenticated voter using a MongoDB transaction.
 */
async function submitVote(req, res, next) {
  const rawElectionId = req.body?.electionId;
  const safeElectionId = isValidObjectId(rawElectionId) ? rawElectionId : null;

  try {
    const parsed = submitVoteSchema.safeParse(req.body);
    if (!parsed.success) {
      await recordAuditEvent({
        actorId: req.user.id,
        eventType: 'voting',
        action: 'VOTE_SUBMISSION_FAILED',
        entityType: 'VoterParticipation',
        entityId: safeElectionId,
        status: 'failure',
        details: { reason: 'validation_failed' },
      });
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid vote submission data',
      });
    }

    const receipt = await voteService.submitVote(
      req.user.id,
      parsed.data.electionId,
      parsed.data.candidateId
    );

    // Log participation success ONLY (never log candidateId or ballotId)
    await recordAuditEvent({
      actorId: req.user.id,
      eventType: 'voting',
      action: 'VOTE_SUBMITTED',
      entityType: 'VoterParticipation',
      entityId: parsed.data.electionId,
      status: 'success',
      details: { electionId: parsed.data.electionId },
    });

    return res.status(201).json({
      success: true,
      message: 'Your ballot has been securely recorded.',
      receipt,
    });
  } catch (error) {
    await recordAuditEvent({
      actorId: req.user.id,
      eventType: 'voting',
      action: 'VOTE_SUBMISSION_FAILED',
      entityType: 'VoterParticipation',
      entityId: safeElectionId,
      status: 'failure',
      details: { statusCode: error.statusCode || 500 },
    });
    return next(error);
  }
}

module.exports = {
  submitVote,
};
