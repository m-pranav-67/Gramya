const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const controller = require("../controllers/whatsappController");

const router = express.Router();
router.use(authenticate);
router.use(authorize("CLUSTER_MANAGER", "SUPER_ADMIN"));

router.get("/recipients", controller.listRecipients);
router.get("/templates", controller.listTemplates);

module.exports = router;
