const express = require('express');
const { getDashboard } = require('../controllers/adminController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/dashboard', getDashboard);

module.exports = router;

