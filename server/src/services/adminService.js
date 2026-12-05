const Election = require('../models/Election');
const Candidate = require('../models/Candidate');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');

/**
 * Aggregates election counts by status, total candidates, registered voters, and recent audit activity.
 */
async function getDashboardStats() {
  const [statusCounts, totalCandidates, totalRegisteredVoters, recentLogs] = await Promise.all([
    Election.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Candidate.countDocuments(),
    User.countDocuments({ role: 'voter' }),
    AuditLog.find({
      entityType: { $in: ['Election', 'Candidate', 'User', 'VoterEligibility'] },
    })
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('actorId', 'fullName email role')
      .lean(),
  ]);

  const countsByStatus = {
    draft: 0,
    scheduled: 0,
    active: 0,
    completed: 0,
    cancelled: 0,
  };

  let totalElections = 0;
  for (const row of statusCounts) {
    if (Object.prototype.hasOwnProperty.call(countsByStatus, row._id)) {
      countsByStatus[row._id] = row.count;
    }
    totalElections += row.count;
  }

  const recentActivity = recentLogs.map((log) => ({
    id: log._id.toString(),
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId ? log.entityId.toString() : null,
    actorName: log.actorId?.fullName || 'System',
    details: log.details || {},
    createdAt: log.createdAt,
  }));

  return {
    totalElections,
    draftElections: countsByStatus.draft,
    scheduledElections: countsByStatus.scheduled,
    activeElections: countsByStatus.active,
    completedElections: countsByStatus.completed,
    cancelledElections: countsByStatus.cancelled,
    totalCandidates,
    totalRegisteredVoters,
    recentActivity,
  };
}

module.exports = {
  getDashboardStats,
};

