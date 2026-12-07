const { formatRef } = require('./leadSerializer');

const sanitizeActivity = (activity) => ({
  id: String(activity._id),
  activityId: activity.activityId,
  company: formatRef(activity.company, ['name', 'size']),
  contact: formatRef(activity.contact, ['name', 'email', 'jobTitle']),
  campaign: formatRef(activity.campaign, ['name', 'campaignTag']),
  campaignTag: activity.campaignTag || null,
  anonymousVisitorId: activity.anonymousVisitorId,
  type: activity.type,
  sessionId: activity.sessionId,
  pageUrl: activity.pageUrl || '',
  metadata: activity.metadata || {},
  occurredAt: activity.occurredAt,
  pointsAwarded: activity.pointsAwarded ?? 0,
  createdAt: activity.createdAt,
});

module.exports = { sanitizeActivity };
