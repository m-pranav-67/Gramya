const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const ROLES = Object.freeze([
  "SUPER_ADMIN",
  "CLUSTER_MANAGER",
  "ARTISAN",
  "QUALITY_INSPECTOR",
  "PROCUREMENT_MANAGER",
  "CORPORATE_BUYER",
]);

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    maxlength: 254,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  password: { type: String, required: true, minlength: 8, select: false },
  role: { type: String, enum: ROLES, required: true },
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", default: null },
  isActive: { type: Boolean, default: true },
}, {
  timestamps: true,
  toJSON: {
    transform(doc, result) {
      delete result.password;
      delete result.__v;
      return result;
    },
  },
});

userSchema.index({ role: 1, cluster: 1 });
userSchema.pre("save", async function hashPassword() {
  if (this.isModified("password")) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});

userSchema.methods.verifyPassword = function verifyPassword(password) {
  return bcrypt.compare(password, this.password);
};

const User = mongoose.models.User || mongoose.model("User", userSchema);
module.exports = User;
module.exports.ROLES = ROLES;
