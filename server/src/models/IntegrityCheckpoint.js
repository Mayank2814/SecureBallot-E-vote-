const mongoose = require('mongoose');

const CHECKPOINT_SOURCES = ['system', 'admin', 'cpp-verifier'];

/**
 * Stores independently recorded hash-chain checkpoints per election
 * for tamper detection and external C++ verification.
 */
const integrityCheckpointSchema = new mongoose.Schema(
  {
    electionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Election',
      required: [true, 'Election reference is required'],
    },
    lastSequenceNumber: {
      type: Number,
      required: [true, 'Last sequence number is required'],
      min: [0, 'Last sequence number cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Last sequence number must be an integer',
      },
    },
    latestRecordHash: {
      type: String,
      required: [true, 'Latest record hash is required'],
      trim: true,
    },
    hashVersion: {
      type: String,
      required: [true, 'Hash version is required'],
      trim: true,
      default: 'SHA256-v1',
    },
    checkpointSource: {
      type: String,
      required: true,
      enum: {
        values: CHECKPOINT_SOURCES,
        message: 'Invalid checkpoint source',
      },
      default: 'system',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

integrityCheckpointSchema.index({ electionId: 1, lastSequenceNumber: -1 });
integrityCheckpointSchema.index({ electionId: 1, createdAt: -1 });

module.exports = mongoose.model('IntegrityCheckpoint', integrityCheckpointSchema);

