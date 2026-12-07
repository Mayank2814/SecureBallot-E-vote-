const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
let isConnected = false;

async function connectDatabase() {
  try {
    await prisma.$connect();
    await prisma.$queryRawUnsafe('SELECT 1');
    isConnected = true;
    console.log('MySQL connected via Prisma: secureballot');
    return prisma;
  } catch (error) {
    isConnected = false;
    console.error(`MySQL connection error: ${error.message}`);
    return null;
  }
}

async function disconnectDatabase() {
  isConnected = false;
  await prisma.$disconnect();
}

async function getDatabaseStatus() {
  try {
    await prisma.$queryRawUnsafe('SELECT 1');
    isConnected = true;
    return {
      status: 'connected',
      connected: true,
      name: 'secureballot',
      host: 'localhost:3306',
    };
  } catch {
    isConnected = false;
    return {
      status: 'disconnected',
      connected: false,
      name: 'secureballot',
      host: null,
    };
  }
}

module.exports = {
  prisma,
  connectDatabase,
  disconnectDatabase,
  getDatabaseStatus,
};

