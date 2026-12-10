const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Artisan = require("../models/Artisan");
const Cluster = require("../models/Cluster");
const AppError = require("../utils/AppError");

const PUBLIC_REGISTRATION_ROLES = new Set(["ARTISAN", "CORPORATE_BUYER"]);

function issueToken(user) {
  return jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: "12h" });
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    cluster: user.cluster,
  };
}

async function register({ name, email, password, role } = {}) {
  if (!name || !email || !password || !role) {
    throw new AppError("Name, email, password, and role are required.", 400);
  }
  if (!PUBLIC_REGISTRATION_ROLES.has(role)) {
    throw new AppError("This role requires an administrator invitation.", 403);
  }
  if (typeof password !== "string" || password.length < 8) {
    throw new AppError("Password must contain at least 8 characters.", 400);
  }

  const user = await User.create({ name, email, password, role });
  if (user.role === "ARTISAN") {
    const existingArtisan = await Artisan.findOne({
      name: new RegExp(`^${user.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      $or: [{ user: null }, { user: { $exists: false } }],
    });
    if (existingArtisan) {
      existingArtisan.user = user._id;
      if (!existingArtisan.cluster && user.cluster) {
        existingArtisan.cluster = user.cluster;
      }
      await existingArtisan.save();
    } else {
      let clusterId = user.cluster;
      if (!clusterId) {
        const defaultCluster = await Cluster.findOne({ isActive: true }).select("_id")
          || await Cluster.findOne().select("_id");
        clusterId = defaultCluster?._id;
      }
      await Artisan.create({
        name: user.name,
        user: user._id,
        cluster: clusterId,
      });
    }
  }
  return { token: issueToken(user), user: publicUser(user) };
}

async function login({ email, password } = {}) {
  if (typeof email !== "string" || typeof password !== "string") {
    throw new AppError("Email and password are required.", 400);
  }
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+password");
  if (!user || !user.isActive || !(await user.verifyPassword(password))) {
    throw new AppError("Invalid email or password.", 401);
  }
  return { token: issueToken(user), user: publicUser(user) };
}

module.exports = { login, publicUser, register };
