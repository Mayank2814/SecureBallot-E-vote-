/**
 * Centralized JWT and authentication cookie configuration.
 */
function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      'JWT_SECRET environment variable must be configured and at least 32 characters long.'
    );
  }
  return secret;
}

function getJwtExpiresIn() {
  return process.env.JWT_EXPIRES_IN || '1d';
}

function getCookieName() {
  return process.env.COOKIE_NAME || 'sb_token';
}

function getCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  const secure =
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === 'true'
      : isProd;
  const sameSite = process.env.COOKIE_SAME_SITE || 'lax';

  return {
    httpOnly: true,
    secure,
    sameSite,
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  };
}

module.exports = {
  getJwtSecret,
  getJwtExpiresIn,
  getCookieName,
  getCookieOptions,
};

