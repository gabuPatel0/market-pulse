const companyService = require('../services/company.service');
const scoringService = require('../services/scoring.service');
const { asyncHandler, respond } = require('../utils/controllerHelpers');

const listCompanies = asyncHandler(async (req, res) => {
  const data = await companyService.listCompanies(req.query);
  respond(res, 200, data, 'Companies retrieved');
});

const createCompany = asyncHandler(async (req, res) => {
  const company = await companyService.createCompany(req.body);
  respond(res, 201, { company }, 'Company created');
});

const getCompanyById = asyncHandler(async (req, res) => {
  const data = await companyService.getCompanyById(req.params.id);
  respond(res, 200, data, 'Company retrieved');
});

const updateCompany = asyncHandler(async (req, res) => {
  const company = await companyService.updateCompany(req.params.id, req.body);
  respond(res, 200, { company }, 'Company updated');
});

const archiveCompany = asyncHandler(async (req, res) => {
  const company = await companyService.archiveCompany(req.params.id);
  respond(res, 200, { company }, 'Company archived');
});

const recalculateScore = asyncHandler(async (req, res) => {
  const data = await scoringService.calculateCompanyScore(req.params.id);
  respond(res, 200, data, 'Intent score recalculated');
});

module.exports = {
  listCompanies,
  createCompany,
  getCompanyById,
  updateCompany,
  archiveCompany,
  recalculateScore,
};
