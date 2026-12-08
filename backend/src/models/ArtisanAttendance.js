const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  artisan: { type: mongoose.Schema.Types.ObjectId, ref: "Artisan", required: true, index: true },
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", required: true, index: true },
  date: { type: Date, required: true },
  status: { type: String, enum: ["PRESENT", "ABSENT", "LEAVE"], required: true },
  completedUnits: { type: Number, min: 0, default: 0 },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  notes: { type: String, trim: true, maxlength: 500 },
}, { timestamps: true });

schema.index({ artisan: 1, date: 1 }, { unique: true });
module.exports = mongoose.models.ArtisanAttendance || mongoose.model("ArtisanAttendance", schema);
