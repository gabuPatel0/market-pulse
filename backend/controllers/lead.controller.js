const leadService = require('../services/lead.service');

const listLeads = async (req, res, next) => {
  try {
    const data = await leadService.listLeads(req.user, req.query);
    res.status(200).json({ success: true, data, message: 'Leads retrieved' });
  } catch (err) {
    next(err);
  }
};

const createLead = async (req, res, next) => {
  try {
    const lead = await leadService.createLead(req.user, req.body);
    res.status(201).json({ success: true, data: { lead }, message: 'Lead created' });
  } catch (err) {
    next(err);
  }
};

const getLeadById = async (req, res, next) => {
  try {
    const data = await leadService.getLeadById(req.params.id, req.user);
    res.status(200).json({ success: true, data, message: 'Lead retrieved' });
  } catch (err) {
    next(err);
  }
};

const updateLead = async (req, res, next) => {
  try {
    const lead = await leadService.updateLead(req.params.id, req.user, req.body);
    res.status(200).json({ success: true, data: { lead }, message: 'Lead updated' });
  } catch (err) {
    next(err);
  }
};

const deleteLead = async (req, res, next) => {
  try {
    await leadService.deleteLead(req.params.id, req.user);
    res.status(200).json({ success: true, data: null, message: 'Lead deleted' });
  } catch (err) {
    next(err);
  }
};

module.exports = { listLeads, createLead, getLeadById, updateLead, deleteLead };
