const mongoose = require('mongoose');

const voterEligibilitySchema = new mongoose.Schema(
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
    eligibilityStatus: {
      type: String,
      enum: {
        values: ['pending', 'eligible', 'ineligible', 'revoked'],
        message: 'Invalid eligibility status',
      },
      default: 'eligible',
      required: true,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

// Prevent duplicate eligibility records for the same voter in an election
voterEligibilitySchema.index({ electionId: 1, voterId: 1 }, { unique: true });
voterEligibilitySchema.index({ voterId: 1, eligibilityStatus: 1 });

module.exports = mongoose.model('VoterEligibility', voterEligibilitySchema);

