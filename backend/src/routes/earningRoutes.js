const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const controller = require("../controllers/earningController");

const router = express.Router();
router.use(authenticate);
router.get("/", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "ARTISAN", "PROCUREMENT_MANAGER"), controller.listEarnings);
router.post("/:id/approve", authorize("SUPER_ADMIN", "CLUSTER_MANAGER"), controller.approveEarning);
router.post("/:id/reject", authorize("SUPER_ADMIN", "CLUSTER_MANAGER"), controller.rejectEarning);
router.post("/:id/mark-paid", authorize("SUPER_ADMIN", "PROCUREMENT_MANAGER"), controller.markEarningPaid);

module.exports = router;
