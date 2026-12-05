const mongoose = require('mongoose');

const ENTITY_TYPES = [
  'User',
  'Election',
  'Candidate',
  'VoterEligibility',
  'VoterParticipation',
  'Ballot',
  'IntegrityCheckpoint',
  'System',
];

const EVENT_TYPES = ['auth', 'admin', 'voting', 'integrity', 'system'];
const AUDIT_STATUSES = ['success', 'failure'];

/**
 * Records administrative and system events for auditing.
 * Security rule: Never log passwords, JWTs, or voter-to-candidate mappings.
 */
const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    eventType: {
      type: String,
      enum: {
        values: EVENT_TYPES,
        message: 'Invalid audit event type',
      },
      default: 'system',
      required: true,
    },
    action: {
      type: String,
      required: [true, 'Audit action is required'],
      trim: true,
      maxlength: [100, 'Action cannot exceed 100 characters'],
    },
    entityType: {
      type: String,
      required: [true, 'Entity type is required'],
      enum: {
        values: ENTITY_TYPES,
        message: 'Invalid audit entity type',
      },
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    status: {
      type: String,
      enum: {
        values: AUDIT_STATUSES,
        message: 'Invalid audit status',
      },
      default: 'success',
      required: true,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);

