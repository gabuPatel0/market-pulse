const userService = require('../services/user.service');
const { asyncHandler, respond } = require('../utils/controllerHelpers');

const listUsers = asyncHandler(async (req, res) => {
  const data = await userService.listUsers(req.query);
  respond(res, 200, data, 'Users retrieved');
});

const approveUser = asyncHandler(async (req, res) => {
  const user = await userService.approveUser(req.params.id, req.body);
  respond(res, 200, { user }, 'User updated');
});

module.exports = { listUsers, approveUser };
