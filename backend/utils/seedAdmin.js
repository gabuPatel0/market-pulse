const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const seedAdmin = async () => {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'Admin').trim();

  if (!email || password.length < 6) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (min 6 chars) environment variables');
  }

  await connectDB();

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await User.findOneAndUpdate(
      { email },
      { name, email, passwordHash, role: 'Admin', status: 'active' },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    console.log(`Admin ready: ${admin.email} (${admin.status})`);
  } finally {
    await mongoose.disconnect();
  }
};

seedAdmin().catch((err) => {
  console.error(`Failed to seed Admin: ${err.message}`);
  process.exit(1);
});
