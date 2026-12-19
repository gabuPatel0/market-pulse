const mongoose = require('mongoose');
const rules = require('./rules');
const {
  instrumentMongoose,
  logEvent,
  nowNs,
  elapsedMs,
  roundMs,
} = require('../utils/latencyLogger');

instrumentMongoose(mongoose);

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI environment variable is not defined');
  }

  mongoose.set('strictQuery', true);

  const start = nowNs();
  try {
    const conn = await mongoose.connect(mongoUri);
    if (rules.latency.enabled) {
      logEvent('info', 'db.connect', {
        host: conn.connection.host,
        ms: roundMs(elapsedMs(start)),
      });
    }
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (err) {
    if (rules.latency.enabled) {
      logEvent('error', 'db.connect.error', {
        ms: roundMs(elapsedMs(start)),
        error: err.message,
      });
    }
    console.error(`MongoDB connection error: ${err.message}`);
    throw err;
  }
};

module.exports = connectDB;
