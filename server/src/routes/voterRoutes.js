const express = require('express');
const {
  getDashboard,
  listElections,
  getElectionDetails,
} = require('../controllers/voterController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate, authorizeRoles('voter'));

router.get('/dashboard', getDashboard);
router.get('/elections', listElections);
router.get('/elections/:id', getElectionDetails);

module.exports = router;

