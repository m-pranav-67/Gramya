const mongoose = require("mongoose");

async function connectDatabase(uri, options = {}) {
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, ...options });
  return mongoose.connection;
}

module.exports = connectDatabase;
