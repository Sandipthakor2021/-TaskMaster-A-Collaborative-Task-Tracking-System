const mongoose = require('mongoose');
const config = require('./index');

/**
 * Connects to MongoDB using Mongoose.
 * Exits the process on failure to fail fast in production/deploy environments.
 */
async function connectDB() {
  try {
    mongoose.set('strictQuery', true);
    const conn = await mongoose.connect(config.mongoUri);
    // eslint-disable-next-line no-console
    console.log(`[DB] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[DB] Connection error: ${err.message}`);
    process.exit(1);
  }
}

module.exports = connectDB;
