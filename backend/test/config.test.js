const test = require("node:test");
const assert = require("node:assert/strict");
const { getConfig } = require("../src/config/env");

const keys = ["PORT", "MONGODB_URI", "JWT_SECRET", "CLIENT_URL", "AI_SERVICE_URL"];
const originalValues = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

function setValidConfig() {
  process.env.PORT = "5000";
  process.env.MONGODB_URI = "mongodb://localhost:27017/gramya-test";
  process.env.JWT_SECRET = "test-only-signing-secret-with-more-than-32-characters";
  process.env.CLIENT_URL = "http://localhost:5173";
  process.env.AI_SERVICE_URL = "http://localhost:8000";
}

test("configuration validates and returns required settings", () => {
  setValidConfig();
  const config = getConfig();
  assert.equal(config.port, 5000);
  assert.equal(config.clientUrl, "http://localhost:5173");
  assert.equal(config.aiServiceUrl, "http://localhost:8000");
});

test("configuration rejects a missing secret", () => {
  setValidConfig();
  delete process.env.JWT_SECRET;
  assert.throws(() => getConfig(), /JWT_SECRET/);
});

test.after(() => {
  for (const key of keys) {
    if (originalValues[key] === undefined) delete process.env[key];
    else process.env[key] = originalValues[key];
  }
});
