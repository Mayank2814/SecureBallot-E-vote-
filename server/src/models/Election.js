const mongoose = require('mongoose');

const ELECTION_STATUSES = ['draft', 'scheduled', 'active', 'completed', 'cancelled'];

const electionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Election title is required'],
      trim: true,
      minlength: [3, 'Election title must be at least 3 characters'],
      maxlength: [150, 'Election title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Election description is required'],
      trim: true,
      maxlength: [2000, 'Election description cannot exceed 2000 characters'],
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
      validate: {
        validator(value) {
          return !this.startDate || value > this.startDate;
        },
        message: 'End date must be strictly after start date',
      },
    },
    status: {
      type: String,
      enum: {
        values: ELECTION_STATUSES,
        message: 'Invalid election status',
      },
      default: 'draft',
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator admin reference is required'],
    },
    resultsPublished: {
      type: Boolean,
      default: false,
    },
    resultsPublishedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

electionSchema.index({ status: 1, startDate: 1 });
electionSchema.index({ createdBy: 1 });

module.exports = mongoose.model('Election', electionSchema);

