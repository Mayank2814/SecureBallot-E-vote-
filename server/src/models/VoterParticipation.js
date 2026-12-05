const mongoose = require('mongoose');

/**
 * Tracks whether an eligible voter has submitted a ballot in an election.
 * Privacy rule: Never store candidateId, ballotId, or any ballot choice here.
 */
const voterParticipationSchema = new mongoose.Schema(
  {
    electionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Election',
      required: [true, 'Election reference is required'],
    },
    voterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Voter reference is required'],
    },
    hasVoted: {
      type: Boolean,
      default: false,
      required: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

// Enforce at most one participation record per voter per election
voterParticipationSchema.index({ electionId: 1, voterId: 1 }, { unique: true });

module.exports = mongoose.model('VoterParticipation', voterParticipationSchema);

