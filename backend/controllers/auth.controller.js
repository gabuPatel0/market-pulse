const authService = require('../services/auth.service');

const register = async (req, res, next) => {
  try {
    const user = await authService.register(req.body);
    res.status(201).json({
      success: true,
      data: { user },
      message: 'Registration submitted. Account awaiting Admin approval.',
    });
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const result = await authService.login(req.body);
    res.status(200).json({
      success: true,
      data: result,
      message: 'Login successful',
    });
  } catch (err) {
    next(err);
  }
};

const logout = async (req, res) => {
  res.clearCookie?.('token');
  res.status(200).json({
    success: true,
    data: null,
    message: 'Logged out successfully',
  });
};

const getMe = async (req, res, next) => {
  try {
    const user = await authService.getProfile(req.user.id);
    res.status(200).json({
      success: true,
      data: { user },
      message: 'Profile retrieved',
    });
  } catch (err) {
    next(err);
  }
};

const updateMe = async (req, res, next) => {
  try {
    const user = await authService.updateProfile(req.user.id, req.body);
    res.status(200).json({
      success: true,
      data: { user },
      message: 'Profile updated',
    });
  } catch (err) {
    next(err);
  }
};

const changePassword = async (req, res, next) => {
  try {
    await authService.changePassword(req.user.id, req.body);
    res.status(200).json({
      success: true,
      data: null,
      message: 'Password updated successfully',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, logout, getMe, updateMe, changePassword };
