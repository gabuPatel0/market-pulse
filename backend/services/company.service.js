const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const rules = require('../config/rules');
const { emitCacheInvalidation } = require('../config/socket');
const AppError = require('../utils/AppError');
const { sanitizeContact } = require('../utils/contactSerializer');
const { getIntentTier, normalizeScoreBreakdown } = require('../utils/intentTier');
const { escapeRegex, parsePagination, buildPaginationMeta } = require('../utils/queryHelpers');

const ALLOWED_SORT_FIELDS = ['name', 'intentScore', 'employeeCount', 'createdAt'];

const deriveCompanySize = (employeeCount) => {
  const count = Number(employeeCount);
  if (!Number.isFinite(count) || count < 1) {
    throw new AppError('Employee count must be at least 1', 400);
  }

  for (const [sizeName, bounds] of Object.entries(rules.companySizeCutoffs)) {
    if (count >= bounds.min && count <= bounds.max) {
      return sizeName;
    }
  }
  return 'Large';
};

const sanitizeCompany = (company) => {
  const intentScore = company.intentScore ?? 0;
  return {
    id: String(company._id),
    name: company.name,
    industry: company.industry,
    website: company.website || '',
    city: company.city || '',
    country: company.country || '',
    employeeCount: company.employeeCount,
    size: company.size,
    intentScore,
    intentTier: getIntentTier(intentScore),
    scoreBreakdown: normalizeScoreBreakdown(company.scoreBreakdown),
    highIntentNotified: Boolean(company.highIntentNotified),
    archived: Boolean(company.archived),
    createdAt: company.createdAt,
    updatedAt: company.updatedAt,
  };
};

const listCompanies = async ({
  page = 1,
  limit = 20,
  search,
  size,
  industry,
  minIntentScore,
  maxIntentScore,
  sortBy = 'createdAt',
  order = 'desc',
  archived,
}) => {
  const filter = {
    archived: archived === 'true',
  };

  if (typeof search === 'string' && search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: pattern }, { industry: pattern }, { city: pattern }];
  }

  if (size && Company.SIZES.includes(size)) {
    filter.size = size;
  }

  if (typeof industry === 'string' && industry.trim()) {
    filter.industry = new RegExp(escapeRegex(industry.trim()), 'i');
  }

  const scoreRange = {};
  if (minIntentScore !== undefined && minIntentScore !== '') {
    const minScore = Number(minIntentScore);
    if (Number.isFinite(minScore) && minScore >= 0) {
      scoreRange.$gte = minScore;
    }
  }
  if (maxIntentScore !== undefined && maxIntentScore !== '') {
    const maxScore = Number(maxIntentScore);
    if (Number.isFinite(maxScore) && maxScore >= 0) {
      scoreRange.$lte = maxScore;
    }
  }
  if (Object.keys(scoreRange).length) {
    filter.intentScore = scoreRange;
  }

  const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt';
  const sortDirection = order === 'asc' ? 1 : -1;
  const { pageNum, limitNum, skip } = parsePagination(page, limit);

  const baseArchivedFilter = { archived: archived === 'true' };

  const [companies, total, intentAgg] = await Promise.all([
    Company.find(filter)
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Company.countDocuments(filter),
    Company.aggregate([
      { $match: baseArchivedFilter },
      { $sort: { name: 1 } },
      {
        $group: {
          _id: { $ifNull: ['$intentScore', 0] },
          count: { $sum: 1 },
          sampleName: { $first: '$name' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const tiers = { High: 0, Medium: 0, Low: 0 };
  let totalCompanies = 0;
  const scoreBuckets = intentAgg.map((bucket) => {
    const score = Math.max(0, Math.min(100, Number(bucket._id) || 0));
    const count = Number(bucket.count) || 0;
    totalCompanies += count;
    const tierLabel = getIntentTier(score);
    tiers[tierLabel] = (tiers[tierLabel] || 0) + count;
    return {
      score,
      count,
      sampleName: bucket.sampleName || 'Account',
    };
  });

  return {
    companies: companies.map(sanitizeCompany),
    intentSummary: {
      total: totalCompanies,
      tiers,
      scoreBuckets,
    },
    pagination: buildPaginationMeta(total, pageNum, limitNum),
  };
};

const createCompany = async (payload = {}) => {
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const industry = typeof payload.industry === 'string' ? payload.industry.trim() : '';

  if (!name || !industry) {
    throw new AppError('Company name and industry are required', 400);
  }

  const employeeCount = Number(payload.employeeCount);
  const size = deriveCompanySize(employeeCount);

  const company = await Company.create({
    name,
    industry,
    website: typeof payload.website === 'string' ? payload.website.trim() : '',
    city: typeof payload.city === 'string' ? payload.city.trim() : '',
    country: typeof payload.country === 'string' ? payload.country.trim() : '',
    employeeCount,
    size,
    intentScore: 0,
  });

  emitCacheInvalidation(['companies', 'overview'], { entityId: company._id });
  return sanitizeCompany(company);
};

const getCompanyById = async (companyId) => {
  const company = await Company.findById(companyId).lean();
  if (!company) {
    throw new AppError('Company not found', 404);
  }

  const contacts = await Contact.find({ company: company._id }).sort({ name: 1 }).lean();

  return {
    company: sanitizeCompany(company),
    contacts: contacts.map(sanitizeContact),
  };
};

const updateCompany = async (companyId, payload = {}) => {
  if ('size' in payload || 'intentScore' in payload) {
    throw new AppError('Cannot directly edit company size or intentScore', 400);
  }

  const company = await Company.findById(companyId);
  if (!company) {
    throw new AppError('Company not found', 404);
  }
  if (company.archived) {
    throw new AppError('Cannot update an archived company', 400);
  }

  const stringFields = ['name', 'industry', 'website', 'city', 'country'];
  for (const field of stringFields) {
    if (payload[field] !== undefined) {
      const value = typeof payload[field] === 'string' ? payload[field].trim() : '';
      if ((field === 'name' || field === 'industry') && !value) {
        throw new AppError(`${field} cannot be empty`, 400);
      }
      company[field] = value;
    }
  }

  const previousSize = company.size;
  if (payload.employeeCount !== undefined) {
    const nextCount = Number(payload.employeeCount);
    company.size = deriveCompanySize(nextCount);
    company.employeeCount = nextCount;
  }

  await company.save();

  if (company.size !== previousSize) {
    const nextDefaultValue = rules.defaultPriceListINR[company.size];
    await Lead.updateMany(
      {
        company: company._id,
        valueManuallyAdjusted: false,
        stage: { $nin: Lead.TERMINAL_STAGES },
      },
      { $set: { estimatedValue: nextDefaultValue } }
    );
  }

  emitCacheInvalidation(['companies', 'overview'], { entityId: company._id });
  return sanitizeCompany(company);
};

const archiveCompany = async (companyId) => {
  const company = await Company.findById(companyId);
  if (!company) {
    throw new AppError('Company not found', 404);
  }
  if (company.archived) {
    throw new AppError('Cannot update an archived company', 400);
  }

  company.archived = true;
  await company.save();
  emitCacheInvalidation(['companies', 'overview'], { entityId: company._id });
  return sanitizeCompany(company);
};

module.exports = {
  deriveCompanySize,
  listCompanies,
  createCompany,
  getCompanyById,
  updateCompany,
  archiveCompany,
};
