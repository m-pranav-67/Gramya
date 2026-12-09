const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const definitions = require("../services/resourceDefinitions");
const createResourceController = require("../controllers/resourceController");

function createResourceRouter(definition) {
  const router = express.Router();
  const controller = createResourceController(definition);
  router.use(authenticate);
  router.get("/", authorize(...definition.roles), controller.list);
  router.post("/", authorize(...definition.createRoles), controller.create);
  router.get("/:id", authorize(...definition.roles), controller.getById);
  router.patch("/:id", authorize(...definition.updateRoles), controller.update);
  return router;
}

const routers = Object.fromEntries(
  Object.entries(definitions).map(([name, definition]) => [name, createResourceRouter(definition)]),
);

module.exports = routers;
