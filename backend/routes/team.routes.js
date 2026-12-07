const express = require('express');
const { listTeams, createTeam, updateTeam, deleteTeam } = require('../controllers/team.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/', listTeams);
router.post('/', authorize('Admin'), createTeam);
router.patch('/:id', authorize('Admin'), updateTeam);
router.delete('/:id', authorize('Admin'), deleteTeam);

module.exports = router;
