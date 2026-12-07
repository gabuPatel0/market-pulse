const express = require('express');
const {
  listCampaigns,
  createCampaign,
  getCampaignById,
  updateCampaign,
  archiveCampaign,
  addCampaignAccounts,
  removeCampaignAccount,
} = require('../controllers/campaign.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/', listCampaigns);
router.post('/', authorize('Admin', 'Marketing Manager'), createCampaign);
router.get('/:id', getCampaignById);
router.patch('/:id', authorize('Admin', 'Marketing Manager'), updateCampaign);
router.delete('/:id', authorize('Admin', 'Marketing Manager'), archiveCampaign);
router.post('/:id/accounts', authorize('Admin', 'Marketing Manager'), addCampaignAccounts);
router.delete(
  '/:id/accounts/:companyId',
  authorize('Admin', 'Marketing Manager'),
  removeCampaignAccount
);

module.exports = router;
