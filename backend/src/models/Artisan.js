const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", unique: true, sparse: true },
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", index: true },
  artisanId: { type: String, unique: true, sparse: true, trim: true },
  clusterId: { type: String, trim: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, trim: true, lowercase: true, maxlength: 160 },
  phone: { type: String, trim: true, maxlength: 30 },
  age: { type: Number, min: 18, max: 100 },
  gender: { type: String, enum: ["FEMALE", "MALE", "OTHER", "PREFER_NOT_TO_SAY"] },
  address: { type: String, trim: true, maxlength: 300 },
  skills: [{ type: String, trim: true, maxlength: 80 }],
  skillLevel: { type: String, enum: ["BEGINNER", "INTERMEDIATE", "EXPERT"], default: "INTERMEDIATE" },
  status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
  weeklyCapacity: { type: Number, min: 0, default: 0 },
  dailyCapacityUnits: { type: Number, default: 5, min: 0 },
  dailyWage: { type: Number, default: 450, min: 0 },
  pieceRate: { type: Number, default: 0, min: 0 },
  currentWorkloadUnits: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true },
  isTestRecord: { type: Boolean, default: false },
  reviewToken: { type: String, unique: true, sparse: true, trim: true, index: true },
  joinedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.models.Artisan || mongoose.model("Artisan", schema);
