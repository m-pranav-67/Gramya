const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

module.exports = asyncHandler(async (req, res, next) => {
  const authorization = req.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new AppError("Authentication is required.", 401);

  let payload;
  try {
    payload = jwt.verify(match[1], process.env.JWT_SECRET);
  } catch {
    throw new AppError("Invalid or expired authentication token.", 401);
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new AppError("Authentication is required.", 401);
  req.user = user;
  return next();
});
