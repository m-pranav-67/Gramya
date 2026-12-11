const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const controller = require("../controllers/batchController");

const router = express.Router();
router.use(authenticate);
router.get("/trace/:batchNumber", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "ARTISAN", "QUALITY_INSPECTOR", "CORPORATE_BUYER"), controller.traceBatch);
router.get("/", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "ARTISAN", "QUALITY_INSPECTOR", "CORPORATE_BUYER"), controller.listBatches);
router.post("/", authorize("SUPER_ADMIN", "CLUSTER_MANAGER"), controller.createBatch);

module.exports = router;
