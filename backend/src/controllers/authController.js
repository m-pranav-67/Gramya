const asyncHandler = require("../utils/asyncHandler");
const { login, publicUser, register } = require("../services/authService");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const Cluster = require("../models/Cluster");

const COOKIE_NAME = "gramya_token";

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 12 * 60 * 60 * 1000,
  };
}

const registerUser = asyncHandler(async (req, res) => {
  const result = await register(req.body || {});
  res.cookie(COOKIE_NAME, result.token, cookieOptions());
  res.status(201).json({
    success: true,
    message: "Account created successfully.",
    data: result,
  });
});

const loginUser = asyncHandler(async (req, res) => {
  const result = await login(req.body || {});
  res.cookie(COOKIE_NAME, result.token, cookieOptions());
  res.status(200).json({
    success: true,
    message: "Signed in successfully.",
    data: result,
  });
});

const logoutUser = asyncHandler(async (req, res) => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
  res.status(200).json({
    success: true,
    message: "Signed out successfully.",
    data: null,
  });
});

const getCurrentUser = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    message: "Current user retrieved successfully.",
    data: { user: publicUser(req.user) },
  });
});

const createManagedUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, cluster } = req.body || {};
  const { ROLES } = User;
  if (!name || !email || !password || !ROLES.includes(role)) {
    throw new AppError("Name, email, password, and a supported role are required.", 400);
  }
  if (typeof password !== "string" || password.length < 8) {
    throw new AppError("Password must contain at least 8 characters.", 400);
  }
  if (role === "CLUSTER_MANAGER" && !cluster) {
    throw new AppError("A cluster is required for a cluster manager account.", 400);
  }
  if (cluster && !(await Cluster.exists({ _id: cluster }))) {
    throw new AppError("Cluster not found.", 404);
  }
  const user = await User.create({ name, email, password, role, cluster });
  res.status(201).json({
    success: true,
    message: "User created successfully.",
    data: { user: publicUser(user) },
  });
});

module.exports = { createManagedUser, getCurrentUser, loginUser, logoutUser, registerUser };
