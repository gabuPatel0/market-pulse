const Task = require('../models/Task');
const Company = require('../models/Company');
const Lead = require('../models/Lead');
const User = require('../models/User');
const teamService = require('./team.service');
const { emitCacheInvalidation } = require('../config/socket');
const AppError = require('../utils/AppError');
const { formatRef } = require('../utils/refSerializer');
const { escapeRegex, parsePagination, buildPaginationMeta } = require('../utils/queryHelpers');

const getCallerId = (user) => String(user.id || user._id);

const resolveTaskAssignee = async (targetUserId, caller) => {
  const callerId = getCallerId(caller);
  if (caller.role === 'Sales Representative' && String(targetUserId) !== callerId) {
    throw new AppError('Forbidden: Sales Representatives can only assign tasks to themselves', 403);
  }
  const assignee = await User.findById(targetUserId).lean();
  if (!assignee || assignee.status !== 'active') {
    throw new AppError('Assigned user must be active', 400);
  }
  if (caller.role === 'Sales Manager') {
    const allowedIds = await teamService.getManagedTeamUserIds(callerId);
    if (!allowedIds.includes(String(assignee._id))) {
      throw new AppError('Forbidden: assignee is outside your team scope', 403);
    }
  }
  return assignee._id;
};

const buildTaskScopeFilter = async (user) => {
  if (user.role === 'Admin' || user.role === 'Marketing Manager') {
    return {};
  }
  const callerId = getCallerId(user);
  if (user.role === 'Sales Manager') {
    const ids = await teamService.getManagedTeamUserIds(callerId);
    return { $or: [{ assignedTo: { $in: ids } }, { createdBy: { $in: ids } }] };
  }
  return { $or: [{ assignedTo: callerId }, { createdBy: callerId }] };
};

const assertTaskPermission = async (task, user, { allowAssignee = true } = {}) => {
  if (user.role === 'Admin') return;
  const callerId = getCallerId(user);
  const assigneeId = String(task.assignedTo?._id || task.assignedTo);
  const creatorId = String(task.createdBy?._id || task.createdBy);

  if (creatorId === callerId) return;
  if (allowAssignee && assigneeId === callerId) return;

  if (user.role === 'Sales Manager') {
    const teamIds = await teamService.getManagedTeamUserIds(callerId);
    if (teamIds.includes(assigneeId) || teamIds.includes(creatorId)) return;
  }

  throw new AppError('Forbidden: task is outside your permission scope', 403);
};

const sanitizeTask = (task) => ({
  id: String(task._id),
  title: task.title,
  assignedTo: formatRef(task.assignedTo, ['name', 'email', 'role']),
  createdBy: formatRef(task.createdBy, ['name', 'email', 'role']),
  company: formatRef(task.company, ['name', 'size']),
  lead: formatRef(task.lead, ['title', 'stage']),
  dueDate: task.dueDate,
  status: task.status,
  dueSoonNotified: Boolean(task.dueSoonNotified),
  createdAt: task.createdAt,
  updatedAt: task.updatedAt,
});

const populateTaskQuery = (query) =>
  query
    .populate('assignedTo', 'name email role')
    .populate('createdBy', 'name email role')
    .populate('company', 'name size')
    .populate('lead', 'title stage');

const listTasks = async (user, queryParams = {}) => {
  const {
    page = 1,
    limit = 20,
    status,
    companyId,
    leadId,
    assignedTo,
    overdue,
    search,
  } = queryParams;
  const scopeFilter = await buildTaskScopeFilter(user);
  const filter = { ...scopeFilter };

  if (status && Task.STATUSES.includes(status)) {
    filter.status = status;
  }
  if (companyId) filter.company = companyId;
  if (leadId) filter.lead = leadId;
  if (assignedTo && user.role !== 'Sales Representative') {
    filter.assignedTo = assignedTo;
  }
  if (typeof search === 'string' && search.trim()) {
    filter.title = new RegExp(escapeRegex(search.trim()), 'i');
  }
  if (overdue === 'true') {
    filter.dueDate = { $lt: new Date() };
    filter.status = { $ne: 'completed' };
  }

  const { pageNum, limitNum, skip } = parsePagination(page, limit);

  const [tasks, total] = await Promise.all([
    populateTaskQuery(Task.find(filter)).sort({ dueDate: 1 }).skip(skip).limit(limitNum).lean(),
    Task.countDocuments(filter),
  ]);

  return {
    tasks: tasks.map(sanitizeTask),
    pagination: buildPaginationMeta(total, pageNum, limitNum),
  };
};

const createTask = async (user, payload = {}) => {
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const dueDate = new Date(payload.dueDate);

  if (!title || !payload.assignedTo || Number.isNaN(dueDate.getTime())) {
    throw new AppError('Task title, assignedTo, and valid dueDate are required', 400);
  }

  const status = payload.status || 'pending';
  if (!Task.STATUSES.includes(status)) {
    throw new AppError('Invalid task status', 400);
  }

  const assigneeId = await resolveTaskAssignee(payload.assignedTo, user);

  let companyId = payload.company || null;
  let leadId = payload.lead || null;

  if (leadId) {
    const leadDoc = await Lead.findById(leadId).lean();
    if (!leadDoc) throw new AppError('Lead not found', 404);
    companyId = companyId || String(leadDoc.company);
  }

  if (companyId) {
    const companyDoc = await Company.findById(companyId).lean();
    if (!companyDoc) throw new AppError('Company not found', 404);
  }

  const task = await Task.create({
    title,
    assignedTo: assigneeId,
    createdBy: getCallerId(user),
    company: companyId,
    lead: leadId,
    dueDate,
    status,
  });

  emitCacheInvalidation(['tasks', 'overview'], { entityId: task._id });

  const populated = await populateTaskQuery(Task.findById(task._id)).lean();
  return sanitizeTask(populated);
};

const updateTask = async (taskId, user, payload = {}) => {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new AppError('Task not found', 404);
  }

  await assertTaskPermission(task, user, { allowAssignee: true });

  if (payload.title !== undefined) {
    const trimmed = typeof payload.title === 'string' ? payload.title.trim() : '';
    if (!trimmed) throw new AppError('Task title cannot be empty', 400);
    task.title = trimmed;
  }

  if (payload.assignedTo !== undefined && String(payload.assignedTo) !== String(task.assignedTo)) {
    task.assignedTo = await resolveTaskAssignee(payload.assignedTo, user);
  }

  if (payload.dueDate !== undefined) {
    const nextDue = new Date(payload.dueDate);
    if (Number.isNaN(nextDue.getTime())) {
      throw new AppError('Invalid dueDate', 400);
    }
    task.dueDate = nextDue;
    task.dueSoonNotified = false;
  }

  if (payload.status !== undefined) {
    if (!Task.STATUSES.includes(payload.status)) {
      throw new AppError('Invalid task status', 400);
    }
    task.status = payload.status;
  }

  await task.save();
  emitCacheInvalidation(['tasks', 'overview'], { entityId: task._id });
  const populated = await populateTaskQuery(Task.findById(task._id)).lean();
  return sanitizeTask(populated);
};

const deleteTask = async (taskId, user) => {
  const task = await Task.findById(taskId).lean();
  if (!task) {
    throw new AppError('Task not found', 404);
  }

  await assertTaskPermission(task, user, { allowAssignee: false });
  await Task.findByIdAndDelete(task._id);
  emitCacheInvalidation(['tasks', 'overview'], { entityId: task._id });
};

module.exports = { listTasks, createTask, updateTask, deleteTask };
