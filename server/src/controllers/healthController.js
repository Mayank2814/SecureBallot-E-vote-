const { getDatabaseStatus } = require('../config/db');

/**
 * GET /api/health
 * Reports API server and MongoDB connection health.
 */
async function getHealthStatus(req, res) {
  const database = await getDatabaseStatus();

  res.status(200).json({
    success: true,
    status: database.connected ? 'healthy' : 'degraded',
    service: 'SecureBallot API',
    environment: process.env.NODE_ENV || 'development',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database,
  });
}

module.exports = {
  getHealthStatus,
};

