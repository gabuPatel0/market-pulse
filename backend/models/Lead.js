const mongoose = require('mongoose');

const LEAD_STAGES = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal',
  'Negotiation',
  'Converted',
  'Lost',
];

const TERMINAL_STAGES = ['Converted', 'Lost'];

const stageHistorySchema = new mongoose.Schema(
  {
    stage: {
      type: String,
      enum: LEAD_STAGES,
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const leadSchema = new mongoose.Schema(
  {
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: [true, 'Company is required'],
    },
    contact: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contact',
      default: null,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Assigned user is required'],
    },
    campaign: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Lead title is required'],
      trim: true,
      maxlength: [160, 'Lead title must be at most 160 characters'],
    },
    stage: {
      type: String,
      enum: LEAD_STAGES,
      default: 'New',
    },
    estimatedValue: {
      type: Number,
      required: [true, 'Estimated value is required'],
      min: [0, 'Estimated value cannot be negative'],
    },
    valueManuallyAdjusted: {
      type: Boolean,
      default: false,
    },
    source: {
      type: String,
      trim: true,
      default: 'Manual',
    },
    stageHistory: {
      type: [stageHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

leadSchema.index({ assignedTo: 1, stage: 1 });
leadSchema.index({ company: 1, stage: 1 });
leadSchema.index({ stage: 1, createdAt: -1 });

const Lead = mongoose.model('Lead', leadSchema);
Lead.STAGES = LEAD_STAGES;
Lead.TERMINAL_STAGES = TERMINAL_STAGES;

module.exports = Lead;
