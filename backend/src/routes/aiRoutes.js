const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const controller = require("../controllers/aiController");

const router = express.Router();
router.use(authenticate);
router.get("/status", authorize("SUPER_ADMIN", "CLUSTER_MANAGER"), controller.getStatus);
router.post("/invoke", authorize("SUPER_ADMIN", "CLUSTER_MANAGER"), controller.invokeCapability);

module.exports = router;
