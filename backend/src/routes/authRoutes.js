const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const { authLimiter } = require("../middleware/rateLimit");
const { createManagedUser, getCurrentUser, loginUser, logoutUser, registerUser } = require("../controllers/authController");

const router = express.Router();
router.post("/register", authLimiter, registerUser);
router.post("/login", authLimiter, loginUser);
router.post("/logout", logoutUser);
router.post("/users", authenticate, authorize("SUPER_ADMIN"), createManagedUser);
router.get("/me", authenticate, getCurrentUser);

module.exports = router;
