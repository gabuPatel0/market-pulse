const Campaign = require('../models/Campaign');
const CampaignAccount = require('../models/CampaignAccount');
const Company = require('../models/Company');
const Activity = require('../models/Activity');
const Lead = require('../models/Lead');
const notificationService = require('./notification.service');
const { emitCacheInvalidation } = require('../config/socket');
const AppError = require('../utils/AppError');
const { sanitizeLead } = require('../utils/leadSerializer');
const { formatRef } = require('../utils/refSerializer');
const { escapeRegex, parsePagination, buildPaginationMeta } = require('../utils/queryHelpers');
const { normalizeOriginList } = require('../config/cors');

const VISIT_TYPES = ['homepage_visit', 'product_visit', 'pricing_visit'];

const buildDemoSiteUrl = (campaignTag) => {
  const [baseUrl] = normalizeOriginList(process.env.DEMO_SITE_URL, 'http://localhost:5174');
  return `${baseUrl}?campaign=${encodeURIComponent(campaignTag)}`;
};

const serializeCampaign = (campaign, metrics = {}) => {
  const enquiriesCount = metrics.enquiriesCount ?? 0;
  const goal = campaign.goalEnquiries || 1;
  return {
    id: String(campaign._id),
    name: campaign.name,
    campaignTag: campaign.campaignTag,
    goalEnquiries: campaign.goalEnquiries,
    targetCompanySize: campaign.targetCompanySize,
    startDate: campaign.startDate,
    endDate: campaign.endDate,
    status: campaign.status,
    targetReachedNotified: Boolean(campaign.targetReachedNotified),
    archived: Boolean(campaign.archived),
    createdBy: formatRef(campaign.createdBy, ['name', 'email']),
    enquiriesCount,
    progressPercent: Math.min(100, Math.round((enquiriesCount / goal) * 100)),
    targetedCompaniesCount: metrics.targetedCompaniesCount ?? 0,
    demoSiteUrl: buildDemoSiteUrl(campaign.campaignTag),
    createdAt: campaign.createdAt,
    updatedAt: campaign.updatedAt,
  };
};

const formatTargetedCompanies = (accounts = []) =>
  accounts
    .filter((acc) => acc.company && !acc.company.archived)
    .map((acc) => ({
      id: String(acc.company._id),
      name: acc.company.name,
      size: acc.company.size,
      industry: acc.company.industry,
      intentScore: acc.company.intentScore ?? 0,
    }));

const listCampaigns = async ({ page = 1, limit = 20, status, targetCompanySize, search } = {}) => {
  const filter = { archived: false };

  if (status && Campaign.STATUSES.includes(status)) {
    filter.status = status;
  }
  if (targetCompanySize && Company.SIZES.includes(targetCompanySize)) {
    filter.targetCompanySize = targetCompanySize;
  }
  if (typeof search === 'string' && search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: pattern }, { campaignTag: pattern }];
  }

  const { pageNum, limitNum, skip } = parsePagination(page, limit);

  const [campaigns, total] = await Promise.all([
    Campaign.find(filter)
      .populate('createdBy', 'name email')
      .sort({ startDate: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Campaign.countDocuments(filter),
  ]);

  if (!campaigns.length) {
    return {
      campaigns: [],
      pagination: buildPaginationMeta(total, pageNum, limitNum),
    };
  }

  const campaignIds = campaigns.map((c) => c._id);
  const [enquiries, accounts] = await Promise.all([
    Activity.find({ campaign: { $in: campaignIds }, type: 'contact_form' })
      .select('campaign')
      .lean(),
    CampaignAccount.find({ campaign: { $in: campaignIds } })
      .select('campaign')
      .lean(),
  ]);

  const enquiryCountMap = new Map();
  for (const act of enquiries) {
    const key = String(act.campaign);
    enquiryCountMap.set(key, (enquiryCountMap.get(key) || 0) + 1);
  }

  const accountCountMap = new Map();
  for (const acc of accounts) {
    const key = String(acc.campaign);
    accountCountMap.set(key, (accountCountMap.get(key) || 0) + 1);
  }

  return {
    campaigns: campaigns.map((c) =>
      serializeCampaign(c, {
        enquiriesCount: enquiryCountMap.get(String(c._id)) || 0,
        targetedCompaniesCount: accountCountMap.get(String(c._id)) || 0,
      })
    ),
    pagination: buildPaginationMeta(total, pageNum, limitNum),
  };
};

const addCampaignAccounts = async (
  campaignId,
  { companyIds = [], addAllMatchingSize = false } = {}
) => {
  const campaign = await Campaign.findById(campaignId).lean();
  if (!campaign) {
    throw new AppError('Campaign not found', 404);
  }

  let candidateCompanies = [];
  if (addAllMatchingSize) {
    candidateCompanies = await Company.find({
      archived: false,
      size: campaign.targetCompanySize,
    }).lean();
  } else if (Array.isArray(companyIds) && companyIds.length) {
    const uniqueIds = [...new Set(companyIds.map(String))];
    candidateCompanies = await Company.find({
      _id: { $in: uniqueIds },
      archived: false,
    }).lean();
  }

  const existingAccounts = await CampaignAccount.find({ campaign: campaign._id }).lean();
  const existingSet = new Set(existingAccounts.map((a) => String(a.company)));

  const toInsert = candidateCompanies
    .filter((co) => !existingSet.has(String(co._id)))
    .map((co) => ({
      campaign: campaign._id,
      company: co._id,
    }));

  let addedCount = 0;
  if (toInsert.length) {
    const inserted = await CampaignAccount.insertMany(toInsert, { ordered: false });
    addedCount = inserted.length;
  }

  const allAccounts = await CampaignAccount.find({ campaign: campaign._id })
    .populate('company', 'name size industry intentScore archived')
    .lean();

  emitCacheInvalidation(['campaigns', 'overview'], { entityId: campaign._id });

  return {
    addedCount,
    targetedCompanies: formatTargetedCompanies(allAccounts),
  };
};

const createCampaign = async (user, payload = {}) => {
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const campaignTag =
    typeof payload.campaignTag === 'string' ? payload.campaignTag.trim().toLowerCase() : '';
  const goalEnquiries = Number(payload.goalEnquiries);
  const targetCompanySize = payload.targetCompanySize;
  const status = payload.status || 'active';

  if (!name || !campaignTag) {
    throw new AppError('Campaign name and campaignTag are required', 400);
  }
  if (!Number.isFinite(goalEnquiries) || goalEnquiries < 1) {
    throw new AppError('goalEnquiries must be at least 1', 400);
  }
  if (!Company.SIZES.includes(targetCompanySize)) {
    throw new AppError('Invalid targetCompanySize', 400);
  }
  if (!Campaign.STATUSES.includes(status)) {
    throw new AppError('Invalid campaign status', 400);
  }

  const startDate = new Date(payload.startDate);
  const endDate = new Date(payload.endDate);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    throw new AppError('Valid startDate and endDate are required', 400);
  }
  if (endDate < startDate) {
    throw new AppError('endDate must be on or after startDate', 400);
  }

  const existing = await Campaign.findOne({ campaignTag }).lean();
  if (existing) {
    throw new AppError('campaignTag already exists', 409);
  }

  const campaign = await Campaign.create({
    name,
    campaignTag,
    goalEnquiries,
    targetCompanySize,
    startDate,
    endDate,
    status,
    createdBy: String(user.id || user._id),
  });

  let targetedCompaniesCount = 0;
  if (Array.isArray(payload.companyIds) && payload.companyIds.length) {
    const linked = await addCampaignAccounts(campaign._id, { companyIds: payload.companyIds });
    targetedCompaniesCount = linked.targetedCompanies.length;
  }

  emitCacheInvalidation(['campaigns', 'overview'], { entityId: campaign._id });
  return serializeCampaign(campaign, { enquiriesCount: 0, targetedCompaniesCount });
};

const getCampaignById = async (campaignId) => {
  const campaign = await Campaign.findById(campaignId).populate('createdBy', 'name email').lean();
  if (!campaign) {
    throw new AppError('Campaign not found', 404);
  }

  const [accounts, activities, leads] = await Promise.all([
    CampaignAccount.find({ campaign: campaign._id })
      .populate('company', 'name size industry intentScore archived')
      .lean(),
    Activity.find({ campaign: campaign._id }).lean(),
    Lead.find({ campaign: campaign._id })
      .populate('company', 'name size')
      .populate('assignedTo', 'name email role')
      .lean(),
  ]);

  let totalVisits = 0;
  let brochureDownloads = 0;
  let enquiriesCount = 0;

  for (const act of activities) {
    if (VISIT_TYPES.includes(act.type)) totalVisits += 1;
    else if (act.type === 'brochure_download') brochureDownloads += 1;
    else if (act.type === 'contact_form') enquiriesCount += 1;
  }

  const targetedCompanies = formatTargetedCompanies(accounts);

  return {
    campaign: serializeCampaign(campaign, {
      enquiriesCount,
      targetedCompaniesCount: targetedCompanies.length,
    }),
    targetedCompanies,
    stats: {
      totalVisits,
      brochureDownloads,
      enquiriesCount,
    },
    leads: leads.map(sanitizeLead),
    demoSiteUrl: buildDemoSiteUrl(campaign.campaignTag),
  };
};

const updateCampaign = async (campaignId, payload = {}) => {
  const campaign = await Campaign.findById(campaignId);
  if (!campaign) {
    throw new AppError('Campaign not found', 404);
  }

  if (payload.campaignTag !== undefined) {
    const nextTag = String(payload.campaignTag).trim().toLowerCase();
    if (!nextTag) {
      throw new AppError('campaignTag cannot be empty', 400);
    }
    if (nextTag !== campaign.campaignTag) {
      const hasAttributed = await Activity.exists({ campaign: campaign._id });
      if (hasAttributed) {
        throw new AppError('Cannot modify campaignTag after activities have been attributed', 400);
      }
      const dup = await Campaign.findOne({ campaignTag: nextTag }).lean();
      if (dup) {
        throw new AppError('campaignTag already exists', 409);
      }
      campaign.campaignTag = nextTag;
    }
  }

  if (payload.name !== undefined) {
    const trimmed = typeof payload.name === 'string' ? payload.name.trim() : '';
    if (!trimmed) throw new AppError('Campaign name cannot be empty', 400);
    campaign.name = trimmed;
  }
  if (payload.goalEnquiries !== undefined) {
    const goal = Number(payload.goalEnquiries);
    if (!Number.isFinite(goal) || goal < 1) {
      throw new AppError('goalEnquiries must be at least 1', 400);
    }
    campaign.goalEnquiries = goal;
  }
  if (payload.targetCompanySize !== undefined) {
    if (!Company.SIZES.includes(payload.targetCompanySize)) {
      throw new AppError('Invalid targetCompanySize', 400);
    }
    campaign.targetCompanySize = payload.targetCompanySize;
  }
  if (payload.status !== undefined) {
    if (!Campaign.STATUSES.includes(payload.status)) {
      throw new AppError('Invalid campaign status', 400);
    }
    campaign.status = payload.status;
  }

  const nextStart =
    payload.startDate !== undefined ? new Date(payload.startDate) : campaign.startDate;
  const nextEnd = payload.endDate !== undefined ? new Date(payload.endDate) : campaign.endDate;
  if (Number.isNaN(nextStart.getTime()) || Number.isNaN(nextEnd.getTime())) {
    throw new AppError('Invalid campaign date', 400);
  }
  if (nextEnd < nextStart) {
    throw new AppError('endDate must be on or after startDate', 400);
  }
  campaign.startDate = nextStart;
  campaign.endDate = nextEnd;

  await campaign.save();
  await evaluateCampaignProgress(campaign._id);
  emitCacheInvalidation(['campaigns', 'overview'], { entityId: campaign._id });
  return getCampaignById(campaign._id).then((d) => d.campaign);
};

const archiveCampaign = async (campaignId) => {
  const campaign = await Campaign.findById(campaignId);
  if (!campaign) {
    throw new AppError('Campaign not found', 404);
  }
  campaign.archived = true;
  await campaign.save();
  emitCacheInvalidation(['campaigns', 'overview'], { entityId: campaign._id });
  return serializeCampaign(campaign);
};

const removeCampaignAccount = async (campaignId, companyId) => {
  const deleted = await CampaignAccount.findOneAndDelete({
    campaign: campaignId,
    company: companyId,
  });
  if (!deleted) {
    throw new AppError('Target company link not found in this campaign', 404);
  }
  emitCacheInvalidation(['campaigns', 'overview'], { entityId: campaignId });
};

const evaluateCampaignProgress = async (campaignId) => {
  if (!campaignId) return null;
  const campaign = await Campaign.findById(campaignId).lean();
  if (!campaign || campaign.archived) return null;

  const enquiriesCount = await Activity.countDocuments({
    campaign: campaign._id,
    type: 'contact_form',
  });

  if (enquiriesCount >= campaign.goalEnquiries && !campaign.targetReachedNotified) {
    const claimed = await Campaign.findOneAndUpdate(
      { _id: campaign._id, targetReachedNotified: false },
      { $set: { targetReachedNotified: true } },
      { new: true }
    );
    if (claimed) {
      await notificationService.onCampaignTargetReached(claimed);
    }
  }

  return enquiriesCount;
};

module.exports = {
  listCampaigns,
  createCampaign,
  getCampaignById,
  updateCampaign,
  archiveCampaign,
  addCampaignAccounts,
  removeCampaignAccount,
  evaluateCampaignProgress,
};
