const User = require('../models/User');
const teamService = require('./team.service');
const { emitCacheInvalidation } = require('../config/socket');
const AppError = require('../utils/AppError');
const { sanitizeUser } = require('../utils/userSerializer');
const { escapeRegex, parsePagination, buildPaginationMeta } = require('../utils/queryHelpers');

const listUsers = async ({ status, role, search, page = 1, limit = 20 }) => {
  const filter = {};

  if (status && User.STATUSES.includes(status)) {
    filter.status = status;
  }
  if (role && User.ROLES.includes(role)) {
    filter.role = role;
  }
  if (typeof search === 'string' && search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const { pageNum, limitNum, skip } = parsePagination(page, limit);

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    User.countDocuments(filter),
  ]);

  return {
    users: users.map(sanitizeUser),
    pagination: buildPaginationMeta(total, pageNum, limitNum),
  };
};

const approveUser = async (targetUserId, { role, status }) => {
  if (!User.ROLES.includes(role)) {
    throw new AppError('Invalid role specified', 400);
  }
  if (!['active', 'inactive'].includes(status)) {
    throw new AppError('Status must be active or inactive', 400);
  }

  const user = await User.findById(targetUserId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const isRemovingAdminAccess =
    user.role === 'Admin' && user.status === 'active' && (role !== 'Admin' || status !== 'active');

  if (isRemovingAdminAccess) {
    const activeAdmins = await User.countDocuments({ role: 'Admin', status: 'active' });
    if (activeAdmins <= 1) {
      throw new AppError('Cannot demote or deactivate the sole active Admin', 400);
    }
  }

  if (user.role === 'Sales Manager' && (role !== 'Sales Manager' || status !== 'active')) {
    await teamService.assertNotTeamManager(user._id);
  }

  const shouldDetachFromTeam =
    (user.role === 'Sales Representative' || user.role === 'Sales Manager') &&
    (role !== user.role || status !== 'active');

  user.role = role;
  user.status = status;
  await user.save();

  if (shouldDetachFromTeam) {
    await teamService.clearUserTeam(user._id);
    const updatedUser = await User.findById(user._id).lean();
    emitCacheInvalidation(['users', 'teams']);
    return sanitizeUser(updatedUser || user);
  }

  emitCacheInvalidation(['users', 'teams']);
  return sanitizeUser(user);
};

module.exports = { listUsers, approveUser };
