const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Team name is required'],
      trim: true,
      minlength: [2, 'Team name must be at least 2 characters'],
      maxlength: [100, 'Team name must be at most 100 characters'],
    },
    manager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Team manager is required'],
    },
  },
  {
    timestamps: true,
  }
);

teamSchema.index({ name: 1 }, { unique: true });
teamSchema.index({ manager: 1 }, { unique: true });

module.exports = mongoose.model('Team', teamSchema);
