const notificationService = require('./notification.service');

const onHighIntentCompany = (company) => notificationService.onHighIntentCompany(company);
const onCampaignTargetReached = (campaign) => notificationService.onCampaignTargetReached(campaign);
const onLeadAssigned = (lead, actor) => notificationService.onLeadAssigned(lead, actor);
const onLeadStageChanged = (lead, previousStage, actor) =>
  notificationService.onLeadStageChanged(lead, previousStage, actor);

module.exports = {
  onHighIntentCompany,
  onCampaignTargetReached,
  onLeadAssigned,
  onLeadStageChanged,
};
