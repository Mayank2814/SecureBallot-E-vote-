const mongoose = require('mongoose');

/**
 * Database-backed per-election sequence counter used inside MongoDB transactions
 * to serialize ballot sequenceNumber allocation across concurrent submissions.
 */
const electionCounterSchema = new mongoose.Schema(
  {
    electionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Election',
      required: true,
      unique: true,
    },
    lastSequence: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

module.exports = mongoose.model('ElectionCounter', electionCounterSchema);

