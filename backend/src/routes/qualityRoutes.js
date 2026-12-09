const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const controller = require("../controllers/qualityController");

const router = express.Router();
router.use(authenticate);
router.get("/", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "QUALITY_INSPECTOR"), controller.listInspections);
router.post("/", authorize("SUPER_ADMIN", "QUALITY_INSPECTOR"), controller.createInspection);

module.exports = router;
