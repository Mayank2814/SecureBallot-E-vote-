require('dotenv').config();
const mongoose = require('mongoose');
const Ballot = require('../models/Ballot');

/**
 * Non-destructive audit script that checks for legacy Milestone 7 placeholder
 * ballot records (hashVersion: 'PENDING-v0' or 'PENDING_MILESTONE_8').
 * Does not modify or delete any historical data.
 */
async function checkLegacyBallots() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/secureballot?replicaSet=rs0';
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });

  try {
    const legacyByElection = await Ballot.aggregate([
      {
        $match: {
          $or: [
            { hashVersion: 'PENDING-v0' },
            { previousHash: 'PENDING_MILESTONE_8' },
            { recordHash: 'PENDING_MILESTONE_8' },
          ],
        },
      },
      {
        $group: {
          _id: '$electionId',
          count: { $sum: 1 },
        },
      },
    ]);

    if (legacyByElection.length === 0) {
      console.log('No legacy PENDING-v0 placeholder ballots found.');
    } else {
      console.log('Legacy placeholder ballots detected (preserved, not modified):');
      for (const item of legacyByElection) {
        console.log(`- Election ${item._id.toString()}: ${item.count} placeholder ballot(s)`);
      }
    }
  } finally {
    await mongoose.connection.close();
  }
}

checkLegacyBallots().catch((err) => {
  console.error('Legacy ballot check failed:', err.message);
  process.exit(1);
});

