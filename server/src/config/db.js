const mongoose = require('mongoose');

const READY_STATE_MAP = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Connects to MongoDB using the configured MONGODB_URI.
 * Uses the `secureballot` database by default if not specified.
 */
async function connectDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/secureballot';

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    return null;
  }
}

/**
 * Returns the current Mongoose connection status for health checks.
 */
function getDatabaseStatus() {
  const stateCode = mongoose.connection.readyState;
  const status = READY_STATE_MAP[stateCode] || 'unknown';

  return {
    status,
    connected: stateCode === 1,
    name: mongoose.connection.name || 'secureballot',
    host: mongoose.connection.host || null,
  };
}

module.exports = {
  connectDatabase,
  getDatabaseStatus,
};

