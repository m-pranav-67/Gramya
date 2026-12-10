const mongoose = require("mongoose");

/**
 * Connect to MongoDB using the provided URI or MONGODB_URI from environment variables.
 */
async function connectDB(uri = process.env.MONGODB_URI, options = {}) {
  if (!uri) {
    throw new Error("MONGODB_URI is not defined in environment variables.");
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set("strictQuery", true);
  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    ...options,
  });

  return conn.connection || mongoose.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

// Export connectDB as default function (compatible with `const connectDatabase = require('./db')`)
// and attach named exports (compatible with `const { connectDB, disconnectDB } = require('./db')`).
connectDB.connectDB = connectDB;
connectDB.disconnectDB = disconnectDB;

module.exports = connectDB;
