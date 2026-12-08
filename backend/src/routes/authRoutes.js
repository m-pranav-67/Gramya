const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const { createManagedUser, getCurrentUser, loginUser, registerUser } = require("../controllers/authController");

const router = express.Router();
router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/users", authenticate, authorize("SUPER_ADMIN"), createManagedUser);
router.get("/me", authenticate, getCurrentUser);

module.exports = router;
