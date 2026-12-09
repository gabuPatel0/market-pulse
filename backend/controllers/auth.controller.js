const authService = require('../services/auth.service');
const { asyncHandler, respond } = require('../utils/controllerHelpers');

const register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.body);
  respond(res, 201, { user }, 'Registration submitted. Account awaiting Admin approval.');
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  respond(res, 200, result, 'Login successful');
});

const logout = asyncHandler(async (req, res) => {
  res.clearCookie?.('token');
  respond(res, 200, null, 'Logged out successfully');
});

const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getProfile(req.user.id);
  respond(res, 200, { user }, 'Profile retrieved');
});

const updateMe = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(req.user.id, req.body);
  respond(res, 200, { user }, 'Profile updated');
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user.id, req.body);
  respond(res, 200, null, 'Password updated successfully');
});

module.exports = { register, login, logout, getMe, updateMe, changePassword };
