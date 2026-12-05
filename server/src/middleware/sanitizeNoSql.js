function hasUnsafeMongoKeys(value) {
  if (!value || typeof value !== 'object') {
    return false;
  }

  if (Array.isArray(value)) {
    return value.some((item) => hasUnsafeMongoKeys(item));
  }

  for (const key of Object.keys(value)) {
    if (key.startsWith('$') || key.includes('.') || key.includes('[$')) {
      return true;
    }
    if (hasUnsafeMongoKeys(value[key])) {
      return true;
    }
  }

  return false;
}

/**
 * Blocks MongoDB operator injection ($gt, $ne, $where, dotted keys) in body, query, and params.
 */
function sanitizeNoSql(req, res, next) {
  if (
    hasUnsafeMongoKeys(req.body) ||
    hasUnsafeMongoKeys(req.query) ||
    hasUnsafeMongoKeys(req.params)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Invalid characters detected in request input',
    });
  }
  return next();
}

module.exports = {
  sanitizeNoSql,
  hasUnsafeMongoKeys,
};

