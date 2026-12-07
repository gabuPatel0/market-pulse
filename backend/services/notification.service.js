const Notification = require('../models/Notification');
const Lead = require('../models/Lead');
const Team = require('../models/Team');
const User = require('../models/User');
const { emitToUser } = require('../config/socket');
const AppError = require('../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../utils/queryHelpers');

const serializeNotification = (doc) => ({
  id: String(doc._id),
  recipient: String(doc.recipient),
  type: doc.type,
  message: doc.message,
  entityType: doc.entityType,
  entityId: String(doc.entityId),
  isRead: Boolean(doc.isRead),
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

const createAndDispatch = async ({ recipient, type, message, entityType, entityId }) => {
  const created = await Notification.create({
    recipient,
    type,
    message,
    entityType,
    entityId,
  });

  const serialized = serializeNotification(created);
  emitToUser(recipient, 'notification:new', serialized);
  return serialized;
};

const dispatchToMany = async (recipientIds, payload) => {
  const unique = [...new Set(recipientIds.filter(Boolean).map(String))];
  await Promise.all(unique.map((recipient) => createAndDispatch({ ...payload, recipient })));
};

const onHighIntentCompany = async (company) => {
  if (!company?._id) return;
  const leads = await Lead.find({ company: company._id }).lean();
  const repIds = [
    ...new Set(
      leads
        .map((l) => l.assignedTo)
        .filter(Boolean)
        .map(String)
    ),
  ];

  const recipients = new Set(repIds);
  if (repIds.length) {
    const reps = await User.find({ _id: { $in: repIds }, status: 'active' }).lean();
    const teamIds = [
      ...new Set(
        reps
          .map((r) => r.team)
          .filter(Boolean)
          .map(String)
      ),
    ];
    if (teamIds.length) {
      const teams = await Team.find({ _id: { $in: teamIds } }).lean();
      teams.forEach((t) => {
        if (t.manager) recipients.add(String(t.manager));
      });
    }
  }

  if (recipients.size === 0) {
    const admins = await User.find({ role: 'Admin', status: 'active' }).lean();
    admins.forEach((a) => recipients.add(String(a._id)));
  }

  await dispatchToMany([...recipients], {
    type: 'high_intent',
    message: `${company.name} reached High buying intent (${company.intentScore}/100).`,
    entityType: 'company',
    entityId: company._id,
  });
};

const onLeadAssigned = async (lead, actor) => {
  const ownerId = lead?.assignedTo ? String(lead.assignedTo._id || lead.assignedTo) : null;
  const actorId = actor ? String(actor.id || actor._id) : null;
  if (!ownerId || ownerId === actorId) return;

  await createAndDispatch({
    recipient: ownerId,
    type: 'lead_assigned',
    message: `Lead "${lead.title}" was assigned to you.`,
    entityType: 'lead',
    entityId: lead._id,
  });
};

const onLeadStageChanged = async (lead, previousStage, actor) => {
  if (!lead?._id) return;
  const actorId = actor ? String(actor.id || actor._id) : null;
  const ownerId = lead.assignedTo ? String(lead.assignedTo._id || lead.assignedTo) : null;

  const recipients = new Set();
  if (ownerId && ownerId !== actorId) {
    recipients.add(ownerId);
  }

  if (actor?.role === 'Sales Representative' && actorId) {
    const actorUser = await User.findById(actorId).lean();
    if (actorUser?.team) {
      const team = await Team.findById(actorUser.team).lean();
      if (team?.manager && String(team.manager) !== actorId) {
        recipients.add(String(team.manager));
      }
    }
  }

  if (recipients.size === 0) return;

  await dispatchToMany([...recipients], {
    type: 'lead_status_changed',
    message: `Lead "${lead.title}" moved from ${previousStage} to ${lead.stage}.`,
    entityType: 'lead',
    entityId: lead._id,
  });
};

const onCampaignTargetReached = async (campaign) => {
  if (!campaign?.createdBy) return;
  await createAndDispatch({
    recipient: String(campaign.createdBy._id || campaign.createdBy),
    type: 'campaign_target_reached',
    message: `Campaign "${campaign.name}" reached its goal of ${campaign.goalEnquiries} enquiries.`,
    entityType: 'campaign',
    entityId: campaign._id,
  });
};

const onTaskDueSoon = async (task) => {
  if (!task?.assignedTo) return;
  await createAndDispatch({
    recipient: String(task.assignedTo._id || task.assignedTo),
    type: 'task_due_soon',
    message: `Task "${task.title}" is due soon.`,
    entityType: 'task',
    entityId: task._id,
  });
};

const listUserNotifications = async (userId, { page = 1, limit = 20 } = {}) => {
  const { pageNum, limitNum, skip } = parsePagination(page, limit);
  const filter = { recipient: userId };

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: userId, isRead: false }),
  ]);

  return {
    notifications: notifications.map(serializeNotification),
    unreadCount,
    pagination: buildPaginationMeta(total, pageNum, limitNum),
  };
};

const markAsRead = async (notificationId, userId) => {
  const notif = await Notification.findById(notificationId);
  if (!notif) {
    throw new AppError('Notification not found', 404);
  }
  if (String(notif.recipient) !== String(userId)) {
    throw new AppError('Forbidden: cannot update another user notification', 403);
  }

  if (!notif.isRead) {
    notif.isRead = true;
    await notif.save();
  }
  return serializeNotification(notif);
};

const markAllAsRead = async (userId) => {
  const result = await Notification.updateMany(
    { recipient: userId, isRead: false },
    { $set: { isRead: true } }
  );
  return { modifiedCount: result?.modifiedCount ?? 0 };
};

module.exports = {
  createAndDispatch,
  onHighIntentCompany,
  onLeadAssigned,
  onLeadStageChanged,
  onCampaignTargetReached,
  onTaskDueSoon,
  listUserNotifications,
  markAsRead,
  markAllAsRead,
};
