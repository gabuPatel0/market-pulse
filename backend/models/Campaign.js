const mongoose = require('mongoose');
const Company = require('./Company');

const CAMPAIGN_STATUSES = ['draft', 'active', 'paused', 'completed'];

const campaignSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Campaign name is required'],
      trim: true,
      maxlength: [160, 'Campaign name must be at most 160 characters'],
    },
    campaignTag: {
      type: String,
      required: [true, 'Campaign tag is required'],
      lowercase: true,
      trim: true,
      maxlength: [80, 'Campaign tag must be at most 80 characters'],
    },
    goalEnquiries: {
      type: Number,
      required: [true, 'Goal enquiries is required'],
      min: [1, 'Goal enquiries must be at least 1'],
    },
    targetCompanySize: {
      type: String,
      enum: Company.SIZES,
      required: [true, 'Target company size is required'],
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    status: {
      type: String,
      enum: CAMPAIGN_STATUSES,
      default: 'active',
    },
    targetReachedNotified: {
      type: Boolean,
      default: false,
    },
    archived: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator is required'],
    },
  },
  {
    timestamps: true,
  }
);

campaignSchema.index({ campaignTag: 1 }, { unique: true });
campaignSchema.index({ archived: 1, status: 1, startDate: -1 });
campaignSchema.index({ targetCompanySize: 1 });

const Campaign = mongoose.model('Campaign', campaignSchema);
Campaign.STATUSES = CAMPAIGN_STATUSES;

module.exports = Campaign;
