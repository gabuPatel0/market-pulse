const express = require('express');
const {
  listLeads,
  createLead,
  getLeadById,
  updateLead,
  deleteLead,
} = require('../controllers/lead.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/', listLeads);
router.post('/', authorize('Admin', 'Sales Manager', 'Sales Representative'), createLead);
router.get('/:id', getLeadById);
router.patch('/:id', authorize('Admin', 'Sales Manager', 'Sales Representative'), updateLead);
router.delete('/:id', authorize('Admin', 'Sales Manager'), deleteLead);

module.exports = router;
