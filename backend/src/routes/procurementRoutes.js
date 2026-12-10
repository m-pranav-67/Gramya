const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const controller = require("../controllers/procurementController");

const router = express.Router();
router.use(authenticate);
router.get("/", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "PROCUREMENT_MANAGER"), controller.listRequests);
router.post("/", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "PROCUREMENT_MANAGER"), controller.createRequest);
router.patch("/:id", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "PROCUREMENT_MANAGER"), controller.updateRequest);
router.post("/:id/approve", authorize("SUPER_ADMIN", "CLUSTER_MANAGER"), controller.approveRequest);
router.post("/:id/reject", authorize("SUPER_ADMIN", "CLUSTER_MANAGER"), controller.rejectRequest);
router.post("/:id/confirm", authorize("SUPER_ADMIN", "PROCUREMENT_MANAGER"), controller.confirmPurchase);
router.post("/:id/receive", authorize("SUPER_ADMIN", "PROCUREMENT_MANAGER"), controller.receivePurchase);

module.exports = router;
