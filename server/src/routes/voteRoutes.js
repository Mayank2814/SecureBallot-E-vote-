const express = require('express');
const { submitVote } = require('../controllers/voteController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const { voteRateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/submit', voteRateLimiter, authenticate, authorizeRoles('voter'), submitVote);

module.exports = router;
