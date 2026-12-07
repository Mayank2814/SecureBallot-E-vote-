const { prisma } = require('../config/prisma');

const FORBIDDEN_DETAIL_KEYS = new Set([
  'password',
  'passwordhash',
  'confirmpassword',
  'token',
  'jwt',
  'cookie',
  'authorization',
  'secret',
  'candidateid',
  'ballotid',
]);

function sanitizeDetails(details) {
  if (!details || typeof details !== 'object' || Array.isArray(details)) {
    return {};
  }

  const safe = {};
  for (const [key, value] of Object.entries(details)) {
    if (FORBIDDEN_DETAIL_KEYS.has(key.toLowerCase())) {
      continue;
    }
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      safe[key] = sanitizeDetails(value);
    } else {
      safe[key] = value;
    }
  }
  return safe;
}

/**
 * Records a sanitized security or administrative audit event.
 * Never stores passwords, tokens, cookies, or voter-to-candidate mappings.
 */
async function recordAuditEvent({
  actorId = null,
  eventType = 'system',
  action,
  entityType,
  entityId = null,
  status = 'success',
  details = {},
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: actorId ? String(actorId) : null,
        eventType,
        action,
        entityType,
        entityId: entityId ? String(entityId) : null,
        status,
        details: sanitizeDetails(details),
      },
    });
  } catch (err) {
    // Audit logging failures must not leak sensitive data or corrupt voting transactions
    console.error(`AuditLog write warning (${action}): ${err.message}`);
  }
}

module.exports = {
  recordAuditEvent,
  sanitizeDetails,
};
