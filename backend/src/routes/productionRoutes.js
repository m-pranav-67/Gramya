const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const controller = require("../controllers/productionController");

const router = express.Router();
router.use(authenticate);
router.get("/", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "ARTISAN"), controller.listTasks);
router.post("/", authorize("SUPER_ADMIN", "CLUSTER_MANAGER"), controller.createTask);
router.post("/:id/approve", authorize("SUPER_ADMIN", "CLUSTER_MANAGER"), controller.approveTask);
router.post("/:id/reject", authorize("SUPER_ADMIN", "CLUSTER_MANAGER"), controller.rejectTask);
router.post("/:id/progress", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "ARTISAN"), controller.recordProgress);

module.exports = router;
