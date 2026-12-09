const rules = require('../config/rules');

const getIntentTier = (score = 0) => {
  if (score >= rules.highIntentThreshold) return 'High';
  if (score >= rules.mediumIntentThreshold) return 'Medium';
  return 'Low';
};

const normalizeScoreBreakdown = (breakdown = {}) => ({
  homepage_visit: breakdown.homepage_visit || 0,
  product_visit: breakdown.product_visit || 0,
  pricing_visit: breakdown.pricing_visit || 0,
  brochure_download: breakdown.brochure_download || 0,
  contact_form: breakdown.contact_form || 0,
  repeat_visit_bonus: breakdown.repeat_visit_bonus || 0,
  rawTotal: breakdown.rawTotal || 0,
});

module.exports = { getIntentTier, normalizeScoreBreakdown };
