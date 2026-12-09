const campaignService = require('../services/campaign.service');
const { asyncHandler, respond } = require('../utils/controllerHelpers');

const listCampaigns = asyncHandler(async (req, res) => {
  const data = await campaignService.listCampaigns(req.query);
  respond(res, 200, data, 'Campaigns retrieved');
});

const createCampaign = asyncHandler(async (req, res) => {
  const campaign = await campaignService.createCampaign(req.user, req.body);
  respond(res, 201, { campaign }, 'Campaign created');
});

const getCampaignById = asyncHandler(async (req, res) => {
  const data = await campaignService.getCampaignById(req.params.id);
  respond(res, 200, data, 'Campaign retrieved');
});

const updateCampaign = asyncHandler(async (req, res) => {
  const campaign = await campaignService.updateCampaign(req.params.id, req.body);
  respond(res, 200, { campaign }, 'Campaign updated');
});

const archiveCampaign = asyncHandler(async (req, res) => {
  const campaign = await campaignService.archiveCampaign(req.params.id);
  respond(res, 200, { campaign }, 'Campaign archived');
});

const addCampaignAccounts = asyncHandler(async (req, res) => {
  const data = await campaignService.addCampaignAccounts(req.params.id, req.body);
  respond(res, 200, data, 'Target accounts updated');
});

const removeCampaignAccount = asyncHandler(async (req, res) => {
  await campaignService.removeCampaignAccount(req.params.id, req.params.companyId);
  respond(res, 200, null, 'Target company removed');
});

module.exports = {
  listCampaigns,
  createCampaign,
  getCampaignById,
  updateCampaign,
  archiveCampaign,
  addCampaignAccounts,
  removeCampaignAccount,
};
