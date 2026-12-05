const mongoose = require('mongoose');

const candidateSchema = new mongoose.Schema(
  {
    electionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Election',
      required: [true, 'Election reference is required'],
    },
    name: {
      type: String,
      required: [true, 'Candidate name is required'],
      trim: true,
      minlength: [2, 'Candidate name must be at least 2 characters'],
      maxlength: [100, 'Candidate name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Candidate description cannot exceed 1000 characters'],
      default: '',
    },
    partyOrAffiliation: {
      type: String,
      trim: true,
      maxlength: [100, 'Party or affiliation cannot exceed 100 characters'],
      default: 'Independent',
    },
    profileImage: {
      type: String,
      trim: true,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

candidateSchema.index({ electionId: 1, name: 1 });

module.exports = mongoose.model('Candidate', candidateSchema);

