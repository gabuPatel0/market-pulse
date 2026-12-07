const userService = require('../services/user.service');

const listUsers = async (req, res, next) => {
  try {
    const data = await userService.listUsers(req.query);
    res.status(200).json({
      success: true,
      data,
      message: 'Users retrieved',
    });
  } catch (err) {
    next(err);
  }
};

const approveUser = async (req, res, next) => {
  try {
    const user = await userService.approveUser(req.params.id, req.body);
    res.status(200).json({
      success: true,
      data: { user },
      message: 'User updated',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { listUsers, approveUser };
