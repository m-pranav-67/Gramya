const test = require("node:test");
const assert = require("node:assert/strict");
const { createRateLimiter } = require("../src/middleware/rateLimit");

test("rateLimiter allows requests within limit and returns 429 when exceeded", () => {
  const limiter = createRateLimiter({ windowMs: 10_000, max: 2, message: "Rate limit exceeded." });
  const req = { ip: "127.0.0.1" };
  let nextCount = 0;
  let statusCode = null;
  let body = null;

  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
  };

  limiter(req, res, () => { nextCount += 1; });
  limiter(req, res, () => { nextCount += 1; });
  assert.equal(nextCount, 2);
  assert.equal(statusCode, null);

  limiter(req, res, () => { nextCount += 1; });
  assert.equal(nextCount, 2);
  assert.equal(statusCode, 429);
  assert.equal(body.success, false);
  assert.equal(body.message, "Rate limit exceeded.");
});
