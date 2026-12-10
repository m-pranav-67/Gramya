const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const controller = require("../controllers/attendanceController");

const router = express.Router();
router.use(authenticate);
router.get("/", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "ARTISAN"), controller.listAttendance);
router.post("/", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "ARTISAN"), controller.recordAttendance);
router.patch("/:id", authorize("SUPER_ADMIN", "CLUSTER_MANAGER", "ARTISAN"), controller.updateAttendance);

module.exports = router;
