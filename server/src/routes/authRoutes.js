const express = require('express');
const {
  register,
  login,
  logout,
  getCurrentUser,
} = require('../controllers/authController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const {
  loginRateLimiter,
  registerRateLimiter,
} = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/register', registerRateLimiter, register);
router.post('/login', loginRateLimiter, login);
router.post('/logout', logout);
router.get('/me', authenticate, getCurrentUser);

// Role-verification endpoints for authorization checks
router.get('/admin-check', authenticate, authorizeRoles('admin'), (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Admin access verified',
    role: req.user.role,
  });
});

router.get('/voter-check', authenticate, authorizeRoles('voter'), (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Voter access verified',
    role: req.user.role,
  });
});

module.exports = router;

