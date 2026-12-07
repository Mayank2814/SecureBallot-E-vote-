const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { prisma } = require('../config/prisma');
const { recordAuditEvent } = require('../services/auditService');
const { registerSchema, loginSchema } = require('../validators/authValidator');
const {
  getCookieName,
  getCookieOptions,
  getJwtExpiresIn,
  getJwtSecret,
} = require('../config/auth');

const BCRYPT_SALT_ROUNDS = 12;

function formatSafeUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    accountStatus: user.accountStatus,
    createdAt: user.createdAt,
  };
}

/**
 * POST /api/auth/register
 * Registers a new voter account. Public registration never assigns the admin role.
 */
async function register(req, res, next) {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return res.status(400).json({
        success: false,
        message: firstIssue?.message || 'Invalid registration data',
      });
    }

    const { fullName, email, password } = parsed.data;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        role: 'voter',
        accountStatus: 'active',
      },
    });

    await recordAuditEvent({
      actorId: user.id,
      eventType: 'auth',
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user.id,
      status: 'success',
      details: { role: 'voter' },
    });

    return res.status(201).json({
      success: true,
      message: 'Registration successful. Please log in.',
      user: formatSafeUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/login
 * Authenticates a user, sets an HttpOnly JWT cookie, and returns safe profile data.
 */
async function login(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return res.status(400).json({
        success: false,
        message: firstIssue?.message || 'Invalid login credentials',
      });
    }

    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      await recordAuditEvent({
        actorId: null,
        eventType: 'auth',
        action: 'USER_LOGIN_FAILED',
        entityType: 'User',
        status: 'failure',
        details: { reason: 'unknown_account' },
      });
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      await recordAuditEvent({
        actorId: user.id,
        eventType: 'auth',
        action: 'USER_LOGIN_FAILED',
        entityType: 'User',
        entityId: user.id,
        status: 'failure',
        details: { reason: 'invalid_password' },
      });
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    if (user.accountStatus !== 'active') {
      await recordAuditEvent({
        actorId: user.id,
        eventType: 'auth',
        action: 'USER_LOGIN_FAILED',
        entityType: 'User',
        entityId: user.id,
        status: 'failure',
        details: { reason: 'inactive_account' },
      });
      return res.status(403).json({
        success: false,
        message: 'Account is not active. Please contact an administrator.',
      });
    }

    const token = jwt.sign(
      { sub: user.id, role: user.role },
      getJwtSecret(),
      { expiresIn: getJwtExpiresIn() }
    );

    res.cookie(getCookieName(), token, getCookieOptions());

    await recordAuditEvent({
      actorId: user.id,
      eventType: 'auth',
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      status: 'success',
      details: { role: user.role },
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      user: formatSafeUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/logout
 * Clears the authentication cookie.
 */
async function logout(req, res) {
  let actorId = null;
  const token = req.cookies?.[getCookieName()];
  if (token) {
    try {
      const decoded = jwt.verify(token, getJwtSecret());
      actorId = decoded.sub || null;
    } catch {
      actorId = null;
    }
  }

  const cookieOptions = getCookieOptions();
  res.clearCookie(getCookieName(), {
    httpOnly: cookieOptions.httpOnly,
    secure: cookieOptions.secure,
    sameSite: cookieOptions.sameSite,
    path: cookieOptions.path,
  });

  await recordAuditEvent({
    actorId,
    eventType: 'auth',
    action: 'USER_LOGOUT',
    entityType: 'User',
    entityId: actorId,
    status: 'success',
  });

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
}

/**
 * GET /api/auth/me
 * Returns the currently authenticated user's safe profile.
 */
function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user,
  });
}

module.exports = {
  register,
  login,
  logout,
  getCurrentUser,
};

