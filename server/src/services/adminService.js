const { prisma } = require('../config/prisma');

/**
 * Aggregates election counts by status, total candidates, registered voters, and recent audit activity.
 */
async function getDashboardStats() {
  const [statusCounts, totalCandidates, totalRegisteredVoters, recentLogs] = await Promise.all([
    prisma.election.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.candidate.count(),
    prisma.user.count({ where: { role: 'voter' } }),
    prisma.auditLog.findMany({
      where: {
        entityType: { in: ['Election', 'Candidate', 'User', 'VoterEligibility'] },
      },
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: {
        actor: {
          select: { fullName: true, email: true, role: true },
        },
      },
    }),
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
    if (Object.prototype.hasOwnProperty.call(countsByStatus, row.status)) {
      countsByStatus[row.status] = row._count._all;
    }
    totalElections += row._count._all;
  }

  const recentActivity = recentLogs.map((log) => ({
    id: log.id,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId || null,
    actorName: log.actor?.fullName || 'System',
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
