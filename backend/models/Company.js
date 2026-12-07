const mongoose = require('mongoose');

const COMPANY_SIZES = ['Small', 'Medium', 'Large'];

const companySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: [150, 'Company name must be at most 150 characters'],
    },
    industry: {
      type: String,
      required: [true, 'Industry is required'],
      trim: true,
      maxlength: [100, 'Industry must be at most 100 characters'],
    },
    website: {
      type: String,
      trim: true,
      default: '',
    },
    city: {
      type: String,
      trim: true,
      default: '',
    },
    country: {
      type: String,
      trim: true,
      default: '',
    },
    employeeCount: {
      type: Number,
      required: [true, 'Employee count is required'],
      min: [1, 'Employee count must be at least 1'],
    },
    size: {
      type: String,
      enum: COMPANY_SIZES,
      required: [true, 'Company size is required'],
    },
    intentScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    scoreBreakdown: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
    highIntentNotified: {
      type: Boolean,
      default: false,
    },
    archived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

companySchema.index({ archived: 1, intentScore: -1 });
companySchema.index({ archived: 1, size: 1 });
companySchema.index({ archived: 1, industry: 1 });
companySchema.index({ name: 1 });

const Company = mongoose.model('Company', companySchema);
Company.SIZES = COMPANY_SIZES;

module.exports = Company;
