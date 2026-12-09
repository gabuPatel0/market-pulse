const leadService = require('../services/lead.service');
const { asyncHandler, respond } = require('../utils/controllerHelpers');

const listLeads = asyncHandler(async (req, res) => {
  const data = await leadService.listLeads(req.user, req.query);
  respond(res, 200, data, 'Leads retrieved');
});

const createLead = asyncHandler(async (req, res) => {
  const lead = await leadService.createLead(req.user, req.body);
  respond(res, 201, { lead }, 'Lead created');
});

const getLeadById = asyncHandler(async (req, res) => {
  const data = await leadService.getLeadById(req.params.id, req.user);
  respond(res, 200, data, 'Lead retrieved');
});

const updateLead = asyncHandler(async (req, res) => {
  const lead = await leadService.updateLead(req.params.id, req.user, req.body);
  respond(res, 200, { lead }, 'Lead updated');
});

const deleteLead = asyncHandler(async (req, res) => {
  await leadService.deleteLead(req.params.id, req.user);
  respond(res, 200, null, 'Lead deleted');
});

module.exports = { listLeads, createLead, getLeadById, updateLead, deleteLead };
