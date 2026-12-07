const campaignService = require('../services/campaign.service');

const listCampaigns = async (req, res, next) => {
  try {
    const data = await campaignService.listCampaigns(req.query);
    res.status(200).json({ success: true, data, message: 'Campaigns retrieved' });
  } catch (err) {
    next(err);
  }
};

const createCampaign = async (req, res, next) => {
  try {
    const campaign = await campaignService.createCampaign(req.user, req.body);
    res.status(201).json({ success: true, data: { campaign }, message: 'Campaign created' });
  } catch (err) {
    next(err);
  }
};

const getCampaignById = async (req, res, next) => {
  try {
    const data = await campaignService.getCampaignById(req.params.id);
    res.status(200).json({ success: true, data, message: 'Campaign retrieved' });
  } catch (err) {
    next(err);
  }
};

const updateCampaign = async (req, res, next) => {
  try {
    const campaign = await campaignService.updateCampaign(req.params.id, req.body);
    res.status(200).json({ success: true, data: { campaign }, message: 'Campaign updated' });
  } catch (err) {
    next(err);
  }
};

const archiveCampaign = async (req, res, next) => {
  try {
    const campaign = await campaignService.archiveCampaign(req.params.id);
    res.status(200).json({ success: true, data: { campaign }, message: 'Campaign archived' });
  } catch (err) {
    next(err);
  }
};

const addCampaignAccounts = async (req, res, next) => {
  try {
    const data = await campaignService.addCampaignAccounts(req.params.id, req.body);
    res.status(200).json({ success: true, data, message: 'Target accounts updated' });
  } catch (err) {
    next(err);
  }
};

const removeCampaignAccount = async (req, res, next) => {
  try {
    await campaignService.removeCampaignAccount(req.params.id, req.params.companyId);
    res.status(200).json({ success: true, data: null, message: 'Target company removed' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listCampaigns,
  createCampaign,
  getCampaignById,
  updateCampaign,
  archiveCampaign,
  addCampaignAccounts,
  removeCampaignAccount,
};
