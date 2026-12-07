const express = require('express');
const {
  listCompanies,
  createCompany,
  getCompanyById,
  updateCompany,
  archiveCompany,
  recalculateScore,
} = require('../controllers/company.controller');
const { getCompanyActivities } = require('../controllers/activity.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/', listCompanies);
router.post('/', createCompany);
router.get('/:id', getCompanyById);
router.get('/:id/activities', getCompanyActivities);
router.post('/:id/recalculate-score', authorize('Admin', 'Sales Manager'), recalculateScore);
router.patch('/:id', updateCompany);
router.delete('/:id', authorize('Admin', 'Sales Manager'), archiveCompany);

module.exports = router;
