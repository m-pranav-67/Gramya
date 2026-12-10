const test = require("node:test");
const assert = require("node:assert/strict");
const errorHandler = require("../src/middleware/errorHandler");
const authorize = require("../src/middleware/authorize");
const { assertEarningCanBePaid, assertProcurementReviewAllowed } = require("../src/services/approvalPolicy");

test("role middleware rejects a role not explicitly allowed", () => {
  let receivedError;
  authorize("SUPER_ADMIN")({ user: { role: "ARTISAN" } }, {}, (error) => {
    receivedError = error;
  });
  assert.equal(receivedError.statusCode, 403);
});

test("procurement requester cannot approve their own request", () => {
  assert.throws(
    () => assertProcurementReviewAllowed(
      { status: "PENDING_APPROVAL", requestedBy: "user-1" },
      "user-1",
    ),
    (error) => error.statusCode === 403,
  );
});

test("procurement request cannot be approved more than once", () => {
  assert.throws(
    () => assertProcurementReviewAllowed(
      { status: "APPROVED", requestedBy: "user-1" },
      "user-2",
    ),
    (error) => error.statusCode === 409,
  );
});

test("an earning cannot be paid before approval", () => {
  assert.throws(() => assertEarningCanBePaid("PENDING_APPROVAL"), (error) => error.statusCode === 409);
  assert.doesNotThrow(() => assertEarningCanBePaid("APPROVED"));
});

test("internal errors do not expose exception details", () => {
  let payload;
  const response = {
    headersSent: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      payload = body;
      return this;
    },
  };
  const originalError = console.error;
  console.error = () => {};
  try {
    errorHandler(new Error("mongodb://private-user:private-password@host"), {}, response, () => {});
  } finally {
    console.error = originalError;
  }
  assert.equal(response.statusCode, 500);
  assert.equal(JSON.stringify(payload).includes("private-password"), false);
});
