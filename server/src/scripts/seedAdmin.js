require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');

const BCRYPT_SALT_ROUNDS = 12;

async function seedAdmin() {
  if (process.env.NODE_ENV === 'production') {
    console.error('Refusing to run development admin seed script in production.');
    process.exit(1);
  }

  const fullName = process.env.SEED_ADMIN_NAME?.trim();
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/secureballot';

  if (!fullName || !email || !password) {
    console.error(
      'Missing SEED_ADMIN_NAME, SEED_ADMIN_EMAIL, or SEED_ADMIN_PASSWORD in environment variables.'
    );
    process.exit(1);
  }

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });

    const existing = await User.findOne({ email });
    if (existing) {
      console.log(`Admin account already exists for ${email} (role: ${existing.role}). Skipping.`);
      return;
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const admin = await User.create({
      fullName,
      email,
      passwordHash,
      role: 'admin',
      accountStatus: 'active',
    });

    await AuditLog.create({
      actorId: admin._id,
      action: 'ADMIN_SEEDED',
      entityType: 'User',
      entityId: admin._id,
      details: { source: 'seedAdmin.js' },
    });

    console.log(`Development admin account created for ${admin.email}.`);
  } catch (error) {
    console.error(`Admin seeding failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

seedAdmin();

