const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const controller = require("../controllers/orderController");

const router = express.Router();
router.use(authenticate);
router.get("/", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "PROCUREMENT_MANAGER", "CORPORATE_BUYER"), controller.listOrders);
router.post("/", authorize("SUPER_ADMIN", "CORPORATE_BUYER"), controller.createOrder);
router.get("/:id", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "PROCUREMENT_MANAGER", "CORPORATE_BUYER"), controller.getOrder);
router.post("/:id/approve-allocation", authorize("SUPER_ADMIN", "CLUSTER_MANAGER"), controller.approveAllocation);

module.exports = router;
