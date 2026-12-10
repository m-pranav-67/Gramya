const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const connectDatabase = require("../src/config/db");

test("database connection failure rejects instead of silently continuing", async () => {
  await assert.rejects(
    connectDatabase("mongodb://127.0.0.1:1/gramya-test", { serverSelectionTimeoutMS: 250 }),
  );
  assert.equal(mongoose.connection.readyState, 0);
});
