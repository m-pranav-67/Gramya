const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const User = require("../src/models/User");
const Inventory = require("../src/models/Inventory");

test("user schema permits only the supported roles", async () => {
  const user = new User({
    name: "Synthetic Artisan",
    email: "artisan@example.test",
    password: "synthetic-password",
    role: "NOT_A_ROLE",
  });

  await assert.rejects(user.validate(), (error) => Boolean(error.errors.role));
});

test("user JSON serialization never includes a password", () => {
  const user = new User({
    name: "Synthetic Artisan",
    email: "artisan@example.test",
    password: "synthetic-password",
    role: "ARTISAN",
  });

  assert.equal(Object.hasOwn(user.toJSON(), "password"), false);
});

test("inventory cannot reserve more stock than is on hand", async () => {
  const inventory = new Inventory({
    cluster: new mongoose.Types.ObjectId(),
    materialName: "Synthetic material",
    unit: "pieces",
    onHand: 3,
    reserved: 4,
  });

  await assert.rejects(inventory.validate(), (error) => Boolean(error.errors.reserved));
});
