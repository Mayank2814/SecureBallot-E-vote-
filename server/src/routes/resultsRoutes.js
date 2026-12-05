const express = require('express');
const { getSummary, getElectionResults } = require('../controllers/resultsController');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/summary', getSummary);
router.get('/:electionId', getElectionResults);

module.exports = router;

