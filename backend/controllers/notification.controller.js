const notificationService = require('../services/notification.service');

const listNotifications = async (req, res, next) => {
  try {
    const data = await notificationService.listUserNotifications(req.user.id, req.query);
    res.status(200).json({ success: true, data, message: 'Notifications retrieved' });
  } catch (err) {
    next(err);
  }
};

const markAsRead = async (req, res, next) => {
  try {
    const notification = await notificationService.markAsRead(req.params.id, req.user.id);
    res.status(200).json({
      success: true,
      data: { notification },
      message: 'Notification marked as read',
    });
  } catch (err) {
    next(err);
  }
};

const markAllAsRead = async (req, res, next) => {
  try {
    const data = await notificationService.markAllAsRead(req.user.id);
    res.status(200).json({
      success: true,
      data,
      message: 'All notifications marked as read',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { listNotifications, markAsRead, markAllAsRead };
