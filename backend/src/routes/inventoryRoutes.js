const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const { getRequirements } = require("../controllers/inventoryController");
const inventoryRecords = require("./resourceRoutes").inventory;

const router = express.Router();
router.use(authenticate);
router.get(
  "/requirements",
  authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "PROCUREMENT_MANAGER", "QUALITY_INSPECTOR"),
  getRequirements,
);
router.use("/", inventoryRecords);

module.exports = router;
