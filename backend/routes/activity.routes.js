const express = require('express');
const {
  trackActivity,
  identifyVisitor,
  listActivities,
} = require('../controllers/activity.controller');
const { protect } = require('../middleware/auth.middleware');

const router = express.Router();

// Public ingestion endpoints (no JWT; CORS permits DEMO_SITE_URL)
router.post('/track', trackActivity);
router.post('/identify', identifyVisitor);

// Protected CRM activity feed
router.get('/', protect, listActivities);

module.exports = router;
