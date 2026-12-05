const mongoose = require('mongoose');

/**
 * Stores anonymous cast ballots linked in a per-election hash chain.
 * Privacy rule: Must NEVER include voterId, email, fullName, or any voter identifier.
 */
const ballotSchema = new mongoose.Schema(
  {
    electionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Election',
      required: [true, 'Election reference is required'],
    },
    candidateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Candidate',
      required: [true, 'Candidate reference is required'],
    },
    sequenceNumber: {
      type: Number,
      required: [true, 'Sequence number is required'],
      min: [1, 'Sequence number must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Sequence number must be an integer',
      },
    },
    previousHash: {
      type: String,
      required: [true, 'Previous hash is required'],
      trim: true,
    },
    recordHash: {
      type: String,
      required: [true, 'Record hash is required'],
      trim: true,
    },
    hashVersion: {
      type: String,
      required: [true, 'Hash version is required'],
      trim: true,
      default: 'SHA256-v1',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

// Sequence number must be unique within each election's ballot chain
ballotSchema.index({ electionId: 1, sequenceNumber: 1 }, { unique: true });
ballotSchema.index({ electionId: 1, recordHash: 1 });

module.exports = mongoose.model('Ballot', ballotSchema);

