const express = require('express');
const { listUsers, approveUser } = require('../controllers/user.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(protect, authorize('Admin'));

router.get('/', listUsers);
router.patch('/:id/approve', approveUser);

module.exports = router;
