const VALID_RECORD_ID_REGEX = /^[a-zA-Z0-9_-]{10,36}$/;

/**
 * Validates both migrated 24-char MongoDB ObjectIds and Prisma CUID/UUID identifiers.
 */
function isValidObjectId(id) {
  return typeof id === 'string' && VALID_RECORD_ID_REGEX.test(id);
}

module.exports = { isValidObjectId };
