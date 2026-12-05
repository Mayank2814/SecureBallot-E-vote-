const express = require('express');
const {
  createElection,
  listElections,
  getElectionById,
  updateElection,
  transitionElectionStatus,
  addCandidateToElection,
  listCandidatesByElection,
  exportElectionBallots,
  listElectionEligibility,
  setVoterEligibility,
  finalizeElectionResults,
} = require('../controllers/electionController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

router.post('/', createElection);
router.get('/', listElections);
router.get('/:id', getElectionById);
router.put('/:id', updateElection);
router.patch('/:id/status', transitionElectionStatus);
router.post('/:id/finalize-results', finalizeElectionResults);
router.get('/:id/export-ballots', exportElectionBallots);

router.post('/:electionId/candidates', addCandidateToElection);
router.get('/:electionId/candidates', listCandidatesByElection);
router.get('/:electionId/eligibility', listElectionEligibility);
router.put('/:electionId/eligibility', setVoterEligibility);

module.exports = router;

