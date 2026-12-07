const mongoose = require('mongoose');

const ACTIVITY_TYPES = [
  'homepage_visit',
  'product_visit',
  'pricing_visit',
  'brochure_download',
  'contact_form',
];

const activitySchema = new mongoose.Schema(
  {
    activityId: {
      type: String,
      required: [true, 'activityId is required'],
      trim: true,
    },
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      default: null,
    },
    contact: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contact',
      default: null,
    },
    campaign: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      default: null,
    },
    campaignTag: {
      type: String,
      trim: true,
      default: null,
    },
    anonymousVisitorId: {
      type: String,
      required: [true, 'anonymousVisitorId is required'],
      trim: true,
    },
    type: {
      type: String,
      enum: ACTIVITY_TYPES,
      required: [true, 'Activity type is required'],
    },
    sessionId: {
      type: String,
      required: [true, 'sessionId is required'],
      trim: true,
    },
    pageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
    occurredAt: {
      type: Date,
      default: Date.now,
    },
    pointsAwarded: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

activitySchema.index({ activityId: 1 }, { unique: true });
activitySchema.index({ company: 1, occurredAt: -1 });
activitySchema.index({ company: 1, occurredAt: -1, sessionId: 1 });
activitySchema.index({ sessionId: 1, occurredAt: -1 });
activitySchema.index({ anonymousVisitorId: 1, company: 1 });
activitySchema.index({ campaignTag: 1, type: 1 });

const Activity = mongoose.model('Activity', activitySchema);
Activity.TYPES = ACTIVITY_TYPES;

module.exports = Activity;
