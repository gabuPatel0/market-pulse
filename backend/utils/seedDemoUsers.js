const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const authService = require('../services/auth.service');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DEMO_USERS = [
  { name: 'Vikram Mehta', email: 'vikram.mehta@marketpulse.in', suggestedRole: 'Sales Manager' },
  { name: 'Sneha Iyer', email: 'sneha.iyer@marketpulse.in', suggestedRole: 'Sales Manager' },
  { name: 'Asha Rao', email: 'asha.rao@marketpulse.in', suggestedRole: 'Sales Representative' },
  {
    name: 'Rohan Kulkarni',
    email: 'rohan.kulkarni@marketpulse.in',
    suggestedRole: 'Sales Representative',
  },
  {
    name: 'Arjun Verma',
    email: 'arjun.verma@marketpulse.in',
    suggestedRole: 'Sales Representative',
  },
  { name: 'Neha Kapoor', email: 'neha.kapoor@marketpulse.in', suggestedRole: 'Marketing Manager' },
];

const seedDemoUsers = async () => {
  const password = process.env.DEMO_USER_PASSWORD || '';
  if (password.length < 6) {
    throw new Error('Set DEMO_USER_PASSWORD (min 6 chars) environment variable before running');
  }

  await connectDB();

  try {
    for (const demo of DEMO_USERS) {
      try {
        const user = await authService.register({
          name: demo.name,
          email: demo.email,
          password,
        });
        console.log(`Registered (pending): ${user.email} | suggested role: ${demo.suggestedRole}`);
      } catch (err) {
        if (err.statusCode === 409) {
          console.log(`Skipped (already exists): ${demo.email}`);
        } else {
          throw err;
        }
      }
    }
  } finally {
    await mongoose.disconnect();
  }
};

seedDemoUsers().catch((err) => {
  console.error(`Failed to seed demo users: ${err.message}`);
  process.exit(1);
});
