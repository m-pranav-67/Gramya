const test = require("node:test");
const assert = require("node:assert/strict");
const createApp = require("../src/app");

test("health endpoint returns the standard response envelope", async () => {
  const server = createApp({ clientUrl: "http://localhost:5173" }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/health`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.status, "ok");
    assert.equal(typeof body.data.database, "string");
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()));
  }
});

test("unknown routes return a consistent 404 response", async () => {
  const server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/not-a-route`);
    const body = await response.json();
    assert.equal(response.status, 404);
    assert.equal(body.success, false);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()));
  }
});

test("protected endpoints reject requests without a bearer token", async () => {
  const server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/auth/me`);
    const body = await response.json();
    assert.equal(response.status, 401);
    assert.equal(body.success, false);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()));
  }
});

test("public registration validates a missing request body", async () => {
  const server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/auth/register`, {
      method: "POST",
    });
    const body = await response.json();
    assert.equal(response.status, 400);
    assert.equal(body.success, false);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()));
  }
});

test("CORS rejects origins other than the configured frontend", async () => {
  const server = createApp({ clientUrl: "http://localhost:5173" }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/health`, {
      headers: { Origin: "http://untrusted.example" },
    });
    const body = await response.json();
    assert.equal(response.status, 403);
    assert.equal(body.success, false);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()));
  }
});
