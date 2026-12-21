const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { sanitizeUser } = require('../utils/userSerializer');
const { traceSpan } = require('../utils/latencyLogger');
const { emitCacheInvalidation } = require('../config/socket');

const SALT_ROUNDS = 12;
const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

const register = async ({ name, email, password }) => {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';

  const errors = [];
  if (trimmedName.length < 2) errors.push('Name must be at least 2 characters');
  if (!EMAIL_REGEX.test(normalizedEmail)) errors.push('Valid email is required');
  if (rawPassword.length < 6) errors.push('Password must be at least 6 characters');

  if (errors.length) {
    throw new AppError('Validation failed', 400, errors);
  }

  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new AppError('Email already registered', 409);
  }

  const passwordHash = await traceSpan('auth.bcryptHash', () =>
    bcrypt.hash(rawPassword, SALT_ROUNDS)
  );
  const user = await User.create({
    name: trimmedName,
    email: normalizedEmail,
    passwordHash,
    role: null,
    status: 'pending',
  });

  emitCacheInvalidation(['users']);
  return sanitizeUser(user);
};

const login = async ({ email, password }) => {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';

  if (!normalizedEmail || !rawPassword) {
    throw new AppError('Email and password are required', 400);
  }

  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const passwordMatches = await traceSpan('auth.bcryptCompare', () =>
    bcrypt.compare(rawPassword, user.passwordHash)
  );
  if (!passwordMatches) {
    throw new AppError('Invalid email or password', 401);
  }

  if (user.status === 'pending') {
    throw new AppError('Account awaiting Admin approval', 403);
  }
  if (user.status === 'inactive') {
    throw new AppError('Account disabled', 403);
  }
  if (!user.role) {
    throw new AppError('Account awaiting Admin approval', 403);
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new AppError('JWT_SECRET is not configured', 500);
  }

  const token = jwt.sign({ id: String(user._id), role: user.role }, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

  return { token, user: sanitizeUser(user) };
};

const getProfile = async (userId) => {
  const user = await User.findById(userId).lean();
  if (!user) {
    throw new AppError('User not found', 404);
  }
  return sanitizeUser(user);
};

const updateProfile = async (userId, payload = {}) => {
  if ('role' in payload || 'status' in payload || 'team' in payload) {
    throw new AppError('Cannot modify role or status from profile', 403);
  }

  const trimmedName = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (trimmedName.length < 2) {
    throw new AppError('Name must be at least 2 characters', 400);
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  user.name = trimmedName;
  await user.save();

  emitCacheInvalidation(['users']);
  return sanitizeUser(user);
};

const changePassword = async (userId, { currentPassword, newPassword }) => {
  const current = typeof currentPassword === 'string' ? currentPassword : '';
  const nextPwd = typeof newPassword === 'string' ? newPassword : '';

  if (!current || nextPwd.length < 6) {
    throw new AppError('Current password and new password (min 6 chars) are required', 400);
  }

  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const matches = await traceSpan('auth.bcryptCompare', () =>
    bcrypt.compare(current, user.passwordHash)
  );
  if (!matches) {
    throw new AppError('Current password is incorrect', 401);
  }

  user.passwordHash = await traceSpan('auth.bcryptHash', () => bcrypt.hash(nextPwd, SALT_ROUNDS));
  await user.save();
};

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
};
