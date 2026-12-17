const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const { authLimiter } = require("../middleware/rateLimit");
const controller = require("../controllers/reviewController");

const router = express.Router();

router.get("/public/:token", controller.getPublicArtisanInfo);
router.post("/public/:token", authLimiter, controller.submitPublicReview);

router.get("/my", authenticate, authorize("ARTISAN"), controller.getMyReviews);
router.get("/cluster", authenticate, authorize("CLUSTER_MANAGER", "SUPER_ADMIN"), controller.getClusterReviews);

module.exports = router;
