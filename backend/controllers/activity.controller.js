const activityService = require('../services/activity.service');
const { asyncHandler, respond } = require('../utils/controllerHelpers');

const trackActivity = asyncHandler(async (req, res) => {
  const result = await activityService.trackActivity(req.body);
  if (result.deduplicated) {
    return respond(res, 200, { deduplicated: true }, 'Activity already recorded');
  }
  return respond(
    res,
    201,
    { activity: result.activity, identified: result.identified },
    'Activity tracked'
  );
});

const identifyVisitor = asyncHandler(async (req, res) => {
  const data = await activityService.identifyVisitor(req.body);
  respond(res, 200, data, data.identified ? 'Visitor identified' : 'Visitor remains anonymous');
});

const listActivities = asyncHandler(async (req, res) => {
  const data = await activityService.listActivities(req.query);
  respond(res, 200, data, 'Activities retrieved');
});

const getCompanyActivities = asyncHandler(async (req, res) => {
  const data = await activityService.getCompanyActivities(req.params.id, req.query);
  respond(res, 200, data, 'Company activities retrieved');
});

module.exports = {
  trackActivity,
  identifyVisitor,
  listActivities,
  getCompanyActivities,
};
