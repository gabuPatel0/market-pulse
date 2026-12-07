const mongoose = require('mongoose');

const USER_ROLES = ['Admin', 'Sales Manager', 'Sales Representative', 'Marketing Manager'];
const USER_STATUSES = ['pending', 'active', 'inactive'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name must be at most 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    role: {
      type: String,
      enum: [...USER_ROLES, null],
      default: null,
    },
    status: {
      type: String,
      enum: USER_STATUSES,
      default: 'pending',
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ status: 1, role: 1 });

const User = mongoose.model('User', userSchema);
User.ROLES = USER_ROLES;
User.STATUSES = USER_STATUSES;

module.exports = User;
