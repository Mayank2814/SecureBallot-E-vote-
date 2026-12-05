const express = require('express');
const {
  updateCandidate,
  deleteCandidate,
} = require('../controllers/candidateController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

router.put('/:candidateId', updateCandidate);
router.delete('/:candidateId', deleteCandidate);

module.exports = router;

