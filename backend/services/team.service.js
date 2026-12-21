const Team = require('../models/Team');
const User = require('../models/User');
const { emitCacheInvalidation } = require('../config/socket');
const AppError = require('../utils/AppError');
const { formatRef } = require('../utils/refSerializer');

const serializeTeam = (team, members = []) => ({
  id: String(team._id),
  name: team.name,
  manager: formatRef(team.manager, ['name', 'email', 'role']),
  members: members.map((m) => formatRef(m, ['name', 'email', 'role'])),
  memberCount: members.length,
  createdAt: team.createdAt,
  updatedAt: team.updatedAt,
});

const validateManager = async (managerId, excludeTeamId = null) => {
  const manager = await User.findById(managerId).lean();
  if (!manager) {
    throw new AppError('Manager user not found', 404);
  }
  if (manager.status !== 'active' || manager.role !== 'Sales Manager') {
    throw new AppError('Team manager must be an active Sales Manager', 400);
  }
  const existing = await Team.find({ manager: managerId }).lean();
  const conflict = existing.find((t) => String(t._id) !== String(excludeTeamId));
  if (conflict) {
    throw new AppError('Sales Manager is already assigned to another team', 409);
  }
};

const validateMembers = async (memberIds = []) => {
  const uniqueIds = [...new Set(memberIds.map(String))];
  if (!uniqueIds.length) return [];

  const reps = await User.find({ _id: { $in: uniqueIds } }).lean();
  if (reps.length !== uniqueIds.length) {
    throw new AppError('One or more selected team members were not found', 404);
  }
  const invalid = reps.find((u) => u.status !== 'active' || u.role !== 'Sales Representative');
  if (invalid) {
    throw new AppError('All team members must be active Sales Representatives', 400);
  }
  return uniqueIds;
};

const getTeamById = async (teamId) => {
  const team = await Team.findById(teamId).populate('manager', 'name email role').lean();
  if (!team) {
    throw new AppError('Team not found', 404);
  }
  const members = await User.find({ team: team._id, role: 'Sales Representative' })
    .sort({ name: 1 })
    .lean();
  return serializeTeam(team, members);
};

const listTeams = async () => {
  const teams = await Team.find({}).populate('manager', 'name email role').sort({ name: 1 }).lean();

  if (!teams.length) return [];

  const teamIds = teams.map((t) => t._id);
  const allMembers = await User.find({ team: { $in: teamIds }, role: 'Sales Representative' })
    .sort({ name: 1 })
    .lean();

  const membersByTeam = new Map();
  for (const member of allMembers) {
    const key = String(member.team);
    if (!membersByTeam.has(key)) membersByTeam.set(key, []);
    membersByTeam.get(key).push(member);
  }

  return teams.map((team) => serializeTeam(team, membersByTeam.get(String(team._id)) || []));
};

const createTeam = async ({ name, managerId, memberIds = [] }) => {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (trimmedName.length < 2 || !managerId) {
    throw new AppError('Team name (min 2 chars) and managerId are required', 400);
  }

  await validateManager(managerId);
  const uniqueMemberIds = await validateMembers(memberIds);

  const team = await Team.create({
    name: trimmedName,
    manager: managerId,
  });

  await User.updateMany(
    { _id: { $in: [managerId, ...uniqueMemberIds] } },
    { $set: { team: team._id } }
  );

  emitCacheInvalidation(['teams', 'users']);
  return getTeamById(team._id);
};

const updateTeam = async (teamId, { name, managerId, memberIds }) => {
  const team = await Team.findById(teamId);
  if (!team) {
    throw new AppError('Team not found', 404);
  }

  let nextName;
  if (name !== undefined) {
    const trimmed = typeof name === 'string' ? name.trim() : '';
    if (trimmed.length < 2) {
      throw new AppError('Team name must be at least 2 characters', 400);
    }
    if (trimmed !== team.name) {
      const nameConflict = await Team.exists({ name: trimmed });
      if (nameConflict && String(nameConflict._id) !== String(team._id)) {
        throw new AppError('Duplicate value for name', 409);
      }
    }
    nextName = trimmed;
  }

  const previousManagerId = team.manager;
  const managerChanged = managerId !== undefined && String(managerId) !== String(previousManagerId);
  if (managerChanged) {
    await validateManager(managerId, team._id);
  }

  const hasMemberUpdate = Array.isArray(memberIds);
  const uniqueMemberIds = hasMemberUpdate ? await validateMembers(memberIds) : null;

  // Persist Team only after all validations succeed, then sync User.team ownership
  if (nextName !== undefined) {
    team.name = nextName;
  }
  if (managerChanged) {
    team.manager = managerId;
  }
  await team.save();

  if (managerChanged) {
    await User.updateMany({ _id: { $in: [previousManagerId] } }, { $set: { team: null } });
    await User.updateMany({ _id: { $in: [managerId] } }, { $set: { team: team._id } });
  }

  if (hasMemberUpdate) {
    await User.updateMany(
      { team: team._id, role: 'Sales Representative', _id: { $nin: uniqueMemberIds } },
      { $set: { team: null } }
    );
    if (uniqueMemberIds.length) {
      await User.updateMany({ _id: { $in: uniqueMemberIds } }, { $set: { team: team._id } });
    }
  }

  emitCacheInvalidation(['teams', 'users']);
  return getTeamById(team._id);
};

const deleteTeam = async (teamId) => {
  const team = await Team.findById(teamId).lean();
  if (!team) {
    throw new AppError('Team not found', 404);
  }

  await Team.findByIdAndDelete(team._id);
  await User.updateMany({ team: team._id }, { $set: { team: null } });
  emitCacheInvalidation(['teams', 'users']);
};

const assertNotTeamManager = async (userId) => {
  const managesTeam = await Team.exists({ manager: userId });
  if (managesTeam) {
    throw new AppError('Reassign or delete the team managed by this Sales Manager first', 400);
  }
};

const clearUserTeam = async (userId) => {
  await User.updateMany({ _id: { $in: [userId] } }, { $set: { team: null } });
  emitCacheInvalidation(['teams', 'users']);
};

const getManagedTeamUserIds = async (managerId) => {
  const team = await Team.findOne({ manager: managerId }).lean();
  if (!team) return [String(managerId)];

  const reps = await User.find({
    team: team._id,
    role: 'Sales Representative',
    status: 'active',
  }).lean();
  return [String(managerId), ...reps.map((r) => String(r._id))];
};

module.exports = {
  listTeams,
  createTeam,
  updateTeam,
  deleteTeam,
  getManagedTeamUserIds,
  assertNotTeamManager,
  clearUserTeam,
};
