const activityService = require('../services/activity.service');

const trackActivity = async (req, res, next) => {
  try {
    const result = await activityService.trackActivity(req.body);
    if (result.deduplicated) {
      return res.status(200).json({
        success: true,
        data: { deduplicated: true },
        message: 'Activity already recorded',
      });
    }
    return res.status(201).json({
      success: true,
      data: { activity: result.activity, identified: result.identified },
      message: 'Activity tracked',
    });
  } catch (err) {
    return next(err);
  }
};

const identifyVisitor = async (req, res, next) => {
  try {
    const data = await activityService.identifyVisitor(req.body);
    res.status(200).json({
      success: true,
      data,
      message: data.identified ? 'Visitor identified' : 'Visitor remains anonymous',
    });
  } catch (err) {
    next(err);
  }
};

const listActivities = async (req, res, next) => {
  try {
    const data = await activityService.listActivities(req.query);
    res.status(200).json({
      success: true,
      data,
      message: 'Activities retrieved',
    });
  } catch (err) {
    next(err);
  }
};

const getCompanyActivities = async (req, res, next) => {
  try {
    const data = await activityService.getCompanyActivities(req.params.id, req.query);
    res.status(200).json({
      success: true,
      data,
      message: 'Company activities retrieved',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  trackActivity,
  identifyVisitor,
  listActivities,
  getCompanyActivities,
};
