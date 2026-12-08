const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const controller = require("../controllers/dispatchController");

const router = express.Router();
router.use(authenticate);
router.get("/", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "CORPORATE_BUYER"), controller.listDispatches);
router.post("/", authorize("SUPER_ADMIN", "CLUSTER_MANAGER"), controller.createDispatch);
router.patch("/:id/status", authorize("SUPER_ADMIN", "CLUSTER_MANAGER"), controller.updateDispatchStatus);

module.exports = router;
