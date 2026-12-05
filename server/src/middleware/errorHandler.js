/**
 * Handles requests to undefined API routes.
 */
function notFoundHandler(req, res, next) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Centralized Express error handler.
 * Never exposes stack traces or internal database errors in API responses.
 */
function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON request payload',
    });
  }

  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'Request payload exceeds maximum allowed size',
    });
  }

  const statusCode = err.statusCode || 500;
  const safeMessage =
    statusCode >= 500 ? 'Internal Server Error' : err.message || 'Request failed';

  if (statusCode >= 500) {
    console.error('Unhandled server error:', err.message);
  }

  return res.status(statusCode).json({
    success: false,
    message: safeMessage,
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
