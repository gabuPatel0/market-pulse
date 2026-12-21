const mongoose = require('mongoose');
const Lead = require('../models/Lead');
const Note = require('../models/Note');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const User = require('../models/User');
const Campaign = require('../models/Campaign');
const teamService = require('./team.service');
const notificationService = require('./notification.service');
const rules = require('../config/rules');
const { emitCacheInvalidation } = require('../config/socket');
const AppError = require('../utils/AppError');
const { sanitizeLead } = require('../utils/leadSerializer');
const { sanitizeNote } = require('../utils/noteSerializer');
const { escapeRegex, parsePagination, buildPaginationMeta } = require('../utils/queryHelpers');

const ALLOWED_SORT_FIELDS = ['createdAt', 'estimatedValue', 'updatedAt'];
const SALES_ASSIGNEE_ROLES = ['Admin', 'Sales Manager', 'Sales Representative'];
const OBJECT_ID_HEX_REGEX = /^[a-fA-F0-9]{24}$/;

const toObjectIdIfHex = (val) =>
  typeof val === 'string' && OBJECT_ID_HEX_REGEX.test(val) ? new mongoose.Types.ObjectId(val) : val;

const castFilterForAggregate = (rawFilter = {}) => {
  const casted = { ...rawFilter };
  for (const field of ['company', 'assignedTo']) {
    const val = casted[field];
    if (typeof val === 'string') {
      casted[field] = toObjectIdIfHex(val);
    } else if (val && typeof val === 'object' && Array.isArray(val.$in)) {
      casted[field] = { ...val, $in: val.$in.map(toObjectIdIfHex) };
    }
  }
  return casted;
};

const getCallerId = (user) => String(user.id || user._id);

const resolveValidAssignee = async (targetUserId, caller) => {
  const targetUser = await User.findById(targetUserId).lean();
  if (!targetUser || targetUser.status !== 'active') {
    throw new AppError('Assigned user must be active', 400);
  }
  if (!SALES_ASSIGNEE_ROLES.includes(targetUser.role)) {
    throw new AppError('Assigned user must hold a sales role', 400);
  }
  if (caller.role === 'Sales Manager') {
    const allowedIds = await teamService.getManagedTeamUserIds(getCallerId(caller));
    if (!allowedIds.includes(String(targetUser._id))) {
      throw new AppError('Forbidden: assignee is outside your team scope', 403);
    }
  }
  return String(targetUser._id);
};

const buildLeadScopeFilter = async (user) => {
  if (user.role === 'Admin' || user.role === 'Marketing Manager') {
    return {};
  }
  const callerId = getCallerId(user);
  if (user.role === 'Sales Manager') {
    const ids = await teamService.getManagedTeamUserIds(callerId);
    return { assignedTo: { $in: ids } };
  }
  return { assignedTo: callerId };
};

const assertLeadVisible = async (lead, user) => {
  if (user.role === 'Admin' || user.role === 'Marketing Manager') return;
  const callerId = getCallerId(user);
  const assignedId = String(lead.assignedTo?._id || lead.assignedTo);

  if (user.role === 'Sales Representative' && assignedId !== callerId) {
    throw new AppError('Forbidden: lead is outside your assignment scope', 403);
  }
  if (user.role === 'Sales Manager') {
    const allowedIds = await teamService.getManagedTeamUserIds(callerId);
    if (!allowedIds.includes(assignedId)) {
      throw new AppError('Forbidden: lead is outside your team scope', 403);
    }
  }
};

const populateLeadQuery = (query) =>
  query
    .populate('company', 'name size archived')
    .populate('contact', 'name email jobTitle')
    .populate('assignedTo', 'name email role')
    .populate('campaign', 'name campaignTag')
    .populate('stageHistory.changedBy', 'name email role');

const listLeads = async (user, queryParams = {}) => {
  const {
    page = 1,
    limit = 20,
    stage,
    companyId,
    assignedTo,
    search,
    sortBy = 'createdAt',
    order = 'desc',
  } = queryParams;

  const scopeFilter = await buildLeadScopeFilter(user);
  const boardFilter = { ...scopeFilter };

  if (companyId) {
    boardFilter.company = companyId;
  }
  if (
    assignedTo &&
    (user.role === 'Admin' || user.role === 'Marketing Manager' || user.role === 'Sales Manager')
  ) {
    if (scopeFilter.assignedTo?.$in) {
      if (scopeFilter.assignedTo.$in.includes(String(assignedTo))) {
        boardFilter.assignedTo = assignedTo;
      } else {
        boardFilter.assignedTo = { $in: [] };
      }
    } else {
      boardFilter.assignedTo = assignedTo;
    }
  }
  if (typeof search === 'string' && search.trim()) {
    boardFilter.title = new RegExp(escapeRegex(search.trim()), 'i');
  }

  const filter = { ...boardFilter };
  if (stage && Lead.STAGES.includes(stage)) {
    filter.stage = stage;
  }

  const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt';
  const sortDir = order === 'asc' ? 1 : -1;
  const { pageNum, limitNum, skip } = parsePagination(page, limit);

  const openScopeFilter = { ...scopeFilter, stage: { $nin: Lead.TERMINAL_STAGES } };

  const [leads, total, stageAgg, openPipelineAgg] = await Promise.all([
    populateLeadQuery(Lead.find(filter))
      .sort({ [sortField]: sortDir })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Lead.countDocuments(filter),
    Lead.aggregate([
      { $match: castFilterForAggregate(boardFilter) },
      {
        $group: {
          _id: '$stage',
          count: { $sum: 1 },
          value: { $sum: { $ifNull: ['$estimatedValue', 0] } },
        },
      },
    ]),
    Lead.aggregate([
      { $match: castFilterForAggregate(openScopeFilter) },
      {
        $group: {
          _id: null,
          total: { $sum: { $ifNull: ['$estimatedValue', 0] } },
        },
      },
    ]),
  ]);

  const stageMap = new Map(
    stageAgg.map((row) => [
      row._id,
      { count: Number(row.count) || 0, value: Number(row.value) || 0 },
    ])
  );
  const stageSummary = Lead.STAGES.map((stageName) => ({
    stage: stageName,
    count: stageMap.get(stageName)?.count || 0,
    value: stageMap.get(stageName)?.value || 0,
  }));
  const openPipelineValue = Number(openPipelineAgg[0]?.total) || 0;

  return {
    leads: leads.map(sanitizeLead),
    openPipelineValue,
    stageSummary,
    pagination: buildPaginationMeta(total, pageNum, limitNum),
  };
};

const createLead = async (user, payload = {}) => {
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  if (!title || !payload.company) {
    throw new AppError('Lead title and company are required', 400);
  }

  const company = await Company.findById(payload.company).lean();
  if (!company) {
    throw new AppError('Company not found', 404);
  }
  if (company.archived) {
    throw new AppError('Cannot create a lead for an archived company', 400);
  }

  let contactId = null;
  if (payload.contact) {
    const contact = await Contact.findById(payload.contact).lean();
    if (!contact) {
      throw new AppError('Contact not found', 404);
    }
    if (String(contact.company) !== String(company._id)) {
      throw new AppError('Selected contact does not belong to the selected company', 400);
    }
    contactId = contact._id;
  }

  const callerId = getCallerId(user);
  let assigneeId = callerId;
  if (payload.assignedTo && user.role !== 'Sales Representative') {
    assigneeId = await resolveValidAssignee(payload.assignedTo, user);
  }

  const initialStage = payload.stage || 'New';
  if (!Lead.STAGES.includes(initialStage)) {
    throw new AppError('Invalid lead stage', 400);
  }

  const hasManualValue =
    payload.estimatedValue !== undefined &&
    payload.estimatedValue !== null &&
    payload.estimatedValue !== '';

  let estimatedValue;
  let valueManuallyAdjusted = false;

  if (hasManualValue) {
    estimatedValue = Number(payload.estimatedValue);
    if (!Number.isFinite(estimatedValue) || estimatedValue < 0) {
      throw new AppError('Estimated value must be a non-negative number', 400);
    }
    valueManuallyAdjusted = true;
  } else {
    estimatedValue = rules.defaultPriceListINR[company.size] ?? rules.defaultPriceListINR.Small;
  }

  let campaignId = null;
  if (payload.campaign) {
    const camp = await Campaign.findById(payload.campaign).lean();
    if (!camp) {
      throw new AppError('Campaign not found', 404);
    }
    if (camp.archived) {
      throw new AppError('Cannot link a lead to an archived campaign', 400);
    }
    campaignId = camp._id;
  }

  const lead = await Lead.create({
    company: company._id,
    contact: contactId,
    assignedTo: assigneeId,
    campaign: campaignId,
    title,
    stage: initialStage,
    estimatedValue,
    valueManuallyAdjusted,
    source:
      typeof payload.source === 'string' && payload.source.trim()
        ? payload.source.trim()
        : 'Manual',
    stageHistory: [{ stage: initialStage, changedBy: callerId, changedAt: new Date() }],
  });

  await notificationService.onLeadAssigned(lead, user);
  emitCacheInvalidation(['leads', 'companies', 'overview'], { entityId: lead._id });

  const populated = await populateLeadQuery(Lead.findById(lead._id)).lean();
  return sanitizeLead(populated);
};

const getLeadById = async (leadId, user) => {
  const lead = await populateLeadQuery(Lead.findById(leadId)).lean();
  if (!lead) {
    throw new AppError('Lead not found', 404);
  }

  await assertLeadVisible(lead, user);

  const notes = await Note.find({ lead: lead._id })
    .populate('author', 'name email role')
    .populate('company', 'name')
    .populate('lead', 'title stage')
    .populate('contact', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  return {
    lead: sanitizeLead(lead),
    notes: notes.map(sanitizeNote),
  };
};

const updateLead = async (leadId, user, payload = {}) => {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new AppError('Lead not found', 404);
  }

  await assertLeadVisible(lead, user);

  if (payload.title !== undefined) {
    const trimmed = typeof payload.title === 'string' ? payload.title.trim() : '';
    if (!trimmed) throw new AppError('Lead title cannot be empty', 400);
    lead.title = trimmed;
  }

  if (payload.contact !== undefined) {
    if (!payload.contact) {
      lead.contact = null;
    } else {
      const contact = await Contact.findById(payload.contact).lean();
      if (!contact) throw new AppError('Contact not found', 404);
      if (String(contact.company) !== String(lead.company)) {
        throw new AppError('Contact does not belong to the lead company', 400);
      }
      lead.contact = contact._id;
    }
  }

  let reassigned = false;
  if (payload.assignedTo !== undefined && String(payload.assignedTo) !== String(lead.assignedTo)) {
    if (user.role === 'Sales Representative') {
      throw new AppError('Forbidden: Sales Representatives cannot reassign leads', 403);
    }
    lead.assignedTo = await resolveValidAssignee(payload.assignedTo, user);
    reassigned = true;
  }

  if (payload.estimatedValue !== undefined) {
    const nextVal = Number(payload.estimatedValue);
    if (!Number.isFinite(nextVal) || nextVal < 0) {
      throw new AppError('Estimated value must be a non-negative number', 400);
    }
    lead.estimatedValue = nextVal;
    lead.valueManuallyAdjusted = true;
  }

  let previousStage = null;
  if (payload.stage !== undefined && payload.stage !== lead.stage) {
    if (!Lead.STAGES.includes(payload.stage)) {
      throw new AppError('Invalid lead stage', 400);
    }
    if (Lead.TERMINAL_STAGES.includes(lead.stage) && user.role !== 'Admin') {
      throw new AppError(
        `Cannot change stage from terminal "${lead.stage}" status unless reopened by Admin`,
        400
      );
    }

    previousStage = lead.stage;
    lead.stage = payload.stage;
    lead.stageHistory = [
      ...(lead.stageHistory || []),
      { stage: payload.stage, changedBy: getCallerId(user), changedAt: new Date() },
    ];
  }

  await lead.save();

  if (reassigned) await notificationService.onLeadAssigned(lead, user);
  if (previousStage) await notificationService.onLeadStageChanged(lead, previousStage, user);
  emitCacheInvalidation(['leads', 'companies', 'overview'], { entityId: lead._id });

  const populated = await populateLeadQuery(Lead.findById(lead._id)).lean();
  return sanitizeLead(populated);
};

const deleteLead = async (leadId, user) => {
  const lead = await Lead.findById(leadId).lean();
  if (!lead) {
    throw new AppError('Lead not found', 404);
  }

  await assertLeadVisible(lead, user);

  await Note.deleteMany({ lead: lead._id, company: null, contact: null });
  await Lead.findByIdAndDelete(lead._id);
  emitCacheInvalidation(['leads', 'companies', 'overview'], { entityId: lead._id });
};

module.exports = {
  listLeads,
  createLead,
  getLeadById,
  updateLead,
  deleteLead,
  assertLeadVisible,
};
