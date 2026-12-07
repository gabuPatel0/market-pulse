const companyService = require('../services/company.service');
const scoringService = require('../services/scoring.service');

const listCompanies = async (req, res, next) => {
  try {
    const data = await companyService.listCompanies(req.query);
    res.status(200).json({ success: true, data, message: 'Companies retrieved' });
  } catch (err) {
    next(err);
  }
};

const createCompany = async (req, res, next) => {
  try {
    const company = await companyService.createCompany(req.body);
    res.status(201).json({ success: true, data: { company }, message: 'Company created' });
  } catch (err) {
    next(err);
  }
};

const getCompanyById = async (req, res, next) => {
  try {
    const data = await companyService.getCompanyById(req.params.id);
    res.status(200).json({ success: true, data, message: 'Company retrieved' });
  } catch (err) {
    next(err);
  }
};

const updateCompany = async (req, res, next) => {
  try {
    const company = await companyService.updateCompany(req.params.id, req.body);
    res.status(200).json({ success: true, data: { company }, message: 'Company updated' });
  } catch (err) {
    next(err);
  }
};

const archiveCompany = async (req, res, next) => {
  try {
    const company = await companyService.archiveCompany(req.params.id);
    res.status(200).json({ success: true, data: { company }, message: 'Company archived' });
  } catch (err) {
    next(err);
  }
};

const recalculateScore = async (req, res, next) => {
  try {
    const data = await scoringService.calculateCompanyScore(req.params.id);
    res.status(200).json({
      success: true,
      data,
      message: 'Intent score recalculated',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listCompanies,
  createCompany,
  getCompanyById,
  updateCompany,
  archiveCompany,
  recalculateScore,
};
