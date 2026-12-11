const asyncHandler = require("../utils/asyncHandler");
const { login, publicUser, register } = require("../services/authService");
const User = require("../models/User");
const Artisan = require("../models/Artisan");
const AppError = require("../utils/AppError");
const Cluster = require("../models/Cluster");

const COOKIE_NAME = "gramya_token";

function cookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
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
  const isProduction = process.env.NODE_ENV === "production";
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
  });
  res.status(200).json({
    success: true,
    message: "Signed out successfully.",
    data: null,
  });
});

const getCurrentUser = asyncHandler(async (req, res) => {
  const user = publicUser(req.user);
  if (req.user.cluster) {
    const clusterDoc = await Cluster.findById(req.user.cluster).select("name").lean();
    if (clusterDoc?.name) {
      user.clusterName = clusterDoc.name;
    }
  }
  if (req.user.role === "ARTISAN") {
    const artisanProfile = await Artisan.findOne({ user: req.user._id })
      .select("phone age gender address skills status")
      .lean();
    if (artisanProfile) {
      user.artisanProfile = artisanProfile;
    }
  }
  res.status(200).json({
    success: true,
    message: "Current user retrieved successfully.",
    data: { user },
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
    throw new AppError("Current password and new password are required.", 400);
  }
  if (newPassword.length < 8) {
    throw new AppError("New password must contain at least 8 characters.", 400);
  }
  const user = await User.findById(req.user._id).select("+password");
  if (!user || !(await user.verifyPassword(currentPassword))) {
    throw new AppError("Current password is incorrect.", 401);
  }
  user.password = newPassword;
  await user.save();
  res.status(200).json({
    success: true,
    message: "Password updated successfully.",
    data: null,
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

module.exports = { changePassword, createManagedUser, getCurrentUser, loginUser, logoutUser, registerUser };
