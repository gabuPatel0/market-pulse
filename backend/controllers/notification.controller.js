const notificationService = require('../services/notification.service');
const { asyncHandler, respond } = require('../utils/controllerHelpers');

const listNotifications = asyncHandler(async (req, res) => {
  const data = await notificationService.listUserNotifications(req.user.id, req.query);
  respond(res, 200, data, 'Notifications retrieved');
});

const markAsRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markAsRead(req.params.id, req.user.id);
  respond(res, 200, { notification }, 'Notification marked as read');
});

const markAllAsRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markAllAsRead(req.user.id);
  respond(res, 200, data, 'All notifications marked as read');
});

module.exports = { listNotifications, markAsRead, markAllAsRead };
