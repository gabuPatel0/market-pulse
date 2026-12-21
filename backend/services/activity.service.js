const Activity = require('../models/Activity');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Campaign = require('../models/Campaign');
const scoringService = require('./scoring.service');
const campaignService = require('./campaign.service');
const { emitCacheInvalidation } = require('../config/socket');
const AppError = require('../utils/AppError');
const { sanitizeActivity } = require('../utils/activitySerializer');
const { parsePagination, buildPaginationMeta } = require('../utils/queryHelpers');

const buildIdentityClauses = (sessionId, anonymousVisitorId) => {
  const clauses = [];
  if (sessionId) clauses.push({ sessionId });
  if (anonymousVisitorId) clauses.push({ anonymousVisitorId });
  return clauses;
};

const resolveActiveContactByEmail = async (email) => {
  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalized) return null;

  const contact = await Contact.findOne({ email: normalized }).lean();
  if (!contact) return null;

  const company = await Company.findById(contact.company).lean();
  if (!company || company.archived) return null;

  return { contact, company };
};

const resolvePriorAttribution = async (sessionId, anonymousVisitorId) => {
  const clauses = buildIdentityClauses(sessionId, anonymousVisitorId);
  if (!clauses.length) return null;

  const prior = await Activity.findOne({ $or: clauses, company: { $ne: null } })
    .sort({ occurredAt: -1 })
    .lean();

  if (!prior || !prior.company) return null;

  const company = await Company.findById(prior.company).lean();
  if (!company || company.archived) return null;

  return {
    contactId: prior.contact || null,
    companyId: company._id,
  };
};

const backfillAnonymousActivities = async ({
  sessionId,
  anonymousVisitorId,
  contactId,
  companyId,
}) => {
  const clauses = buildIdentityClauses(sessionId, anonymousVisitorId);
  if (!clauses.length) return;

  await Activity.updateMany(
    { company: null, $or: clauses },
    { $set: { contact: contactId, company: companyId } }
  );
};

const trackActivity = async (payload = {}) => {
  const activityId = typeof payload.activityId === 'string' ? payload.activityId.trim() : '';
  const sessionId = typeof payload.sessionId === 'string' ? payload.sessionId.trim() : '';
  const anonymousVisitorId =
    typeof payload.anonymousVisitorId === 'string' ? payload.anonymousVisitorId.trim() : '';
  const type = payload.type;

  if (!activityId || !sessionId || !anonymousVisitorId) {
    throw new AppError('activityId, sessionId, and anonymousVisitorId are required', 400);
  }
  if (!Activity.TYPES.includes(type)) {
    throw new AppError('Invalid activity type', 400);
  }

  let occurredAt = new Date();
  if (payload.occurredAt) {
    const parsed = new Date(payload.occurredAt);
    if (Number.isNaN(parsed.getTime())) {
      throw new AppError('Invalid occurredAt timestamp', 400);
    }
    occurredAt = parsed;
  }

  const existing = await Activity.findOne({ activityId }).lean();
  if (existing) {
    return { deduplicated: true };
  }

  let contactId = null;
  let companyId = null;

  if (payload.email) {
    const matched = await resolveActiveContactByEmail(payload.email);
    if (matched) {
      contactId = matched.contact._id;
      companyId = matched.company._id;
      await backfillAnonymousActivities({
        sessionId,
        anonymousVisitorId,
        contactId,
        companyId,
      });
    }
  } else {
    const prior = await resolvePriorAttribution(sessionId, anonymousVisitorId);
    if (prior) {
      contactId = prior.contactId;
      companyId = prior.companyId;
    }
  }

  const campaignTag =
    typeof payload.campaignTag === 'string' && payload.campaignTag.trim()
      ? payload.campaignTag.trim().toLowerCase()
      : null;

  let campaignId = null;
  if (campaignTag) {
    const matchedCampaign = await Campaign.findOne({ campaignTag, archived: false }).lean();
    if (matchedCampaign) {
      campaignId = matchedCampaign._id;
    }
  }

  let created;
  try {
    created = await Activity.create({
      activityId,
      company: companyId,
      contact: contactId,
      campaign: campaignId,
      campaignTag,
      anonymousVisitorId,
      type,
      sessionId,
      pageUrl: typeof payload.pageUrl === 'string' ? payload.pageUrl.trim() : '',
      metadata: payload.metadata && typeof payload.metadata === 'object' ? payload.metadata : {},
      occurredAt,
      pointsAwarded: 0,
    });
  } catch (err) {
    if (err.code === 11000) {
      return { deduplicated: true };
    }
    throw err;
  }

  await scoringService.onActivityRecorded(created);

  if (created.campaign && created.type === 'contact_form') {
    await campaignService.evaluateCampaignProgress(created.campaign);
  }

  emitCacheInvalidation(['activities', 'companies', 'campaigns', 'overview']);

  return {
    deduplicated: false,
    activity: sanitizeActivity(created),
    identified: Boolean(companyId),
  };
};

const identifyVisitor = async ({ email, sessionId, anonymousVisitorId } = {}) => {
  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalized) {
    throw new AppError('Email is required', 400);
  }

  const matched = await resolveActiveContactByEmail(normalized);
  if (!matched) {
    return { identified: false };
  }

  await backfillAnonymousActivities({
    sessionId: typeof sessionId === 'string' ? sessionId.trim() : '',
    anonymousVisitorId: typeof anonymousVisitorId === 'string' ? anonymousVisitorId.trim() : '',
    contactId: matched.contact._id,
    companyId: matched.company._id,
  });

  await scoringService.onSessionIdentified(matched.company._id);

  emitCacheInvalidation(['activities', 'companies', 'campaigns', 'overview']);

  return {
    identified: true,
    contactName: matched.contact.name,
    companyName: matched.company.name,
  };
};

const listActivities = async (queryParams = {}) => {
  const {
    page = 1,
    limit = 20,
    companyId,
    contactId,
    type,
    identifiedOnly,
    campaignTag,
  } = queryParams;
  const filter = {};

  if (companyId) {
    filter.company = companyId;
  } else if (identifiedOnly === 'true') {
    filter.company = { $ne: null };
  }
  if (contactId) filter.contact = contactId;
  if (type && Activity.TYPES.includes(type)) filter.type = type;
  if (typeof campaignTag === 'string' && campaignTag.trim()) {
    filter.campaignTag = campaignTag.trim().toLowerCase();
  }

  const { pageNum, limitNum, skip } = parsePagination(page, limit);

  const [activities, total] = await Promise.all([
    Activity.find(filter)
      .populate('company', 'name size')
      .populate('contact', 'name email jobTitle')
      .sort({ occurredAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Activity.countDocuments(filter),
  ]);

  return {
    activities: activities.map(sanitizeActivity),
    pagination: buildPaginationMeta(total, pageNum, limitNum),
  };
};

const getCompanyActivities = async (companyId, queryParams = {}) => {
  const company = await Company.findById(companyId).lean();
  if (!company) {
    throw new AppError('Company not found', 404);
  }

  const { page = 1, limit = 20, type } = queryParams;
  const filter = { company: company._id };
  if (type && Activity.TYPES.includes(type)) filter.type = type;

  const { pageNum, limitNum, skip } = parsePagination(page, limit);

  const [activities, total] = await Promise.all([
    Activity.find(filter)
      .populate('contact', 'name email jobTitle')
      .sort({ occurredAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Activity.countDocuments(filter),
  ]);

  return {
    activities: activities.map(sanitizeActivity),
    pagination: buildPaginationMeta(total, pageNum, limitNum),
  };
};

module.exports = {
  trackActivity,
  identifyVisitor,
  listActivities,
  getCompanyActivities,
};
