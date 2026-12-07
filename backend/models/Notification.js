const mongoose = require('mongoose');

const NOTIFICATION_TYPES = [
  'high_intent',
  'lead_assigned',
  'lead_status_changed',
  'campaign_target_reached',
  'task_due_soon',
];

const NOTIFICATION_ENTITY_TYPES = ['company', 'lead', 'campaign', 'task'];

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Recipient is required'],
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: [true, 'Notification type is required'],
    },
    message: {
      type: String,
      required: [true, 'Notification message is required'],
      trim: true,
      maxlength: [400, 'Notification message must be at most 400 characters'],
    },
    entityType: {
      type: String,
      enum: NOTIFICATION_ENTITY_TYPES,
      required: [true, 'Entity type is required'],
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Entity ID is required'],
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });

const Notification = mongoose.model('Notification', notificationSchema);
Notification.TYPES = NOTIFICATION_TYPES;
Notification.ENTITY_TYPES = NOTIFICATION_ENTITY_TYPES;

module.exports = Notification;
