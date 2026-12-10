const Artisan = require("../models/Artisan");
const ArtisanAttendance = require("../models/ArtisanAttendance");
const mongoose = require("mongoose");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

async function attendanceScope(user) {
  if (user.role === "CLUSTER_MANAGER") {
    if (!user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
    return { cluster: user.cluster };
  }
  if (user.role === "ARTISAN") {
    const artisan = await Artisan.findOne({ user: user._id }).select("_id");
    return { artisan: artisan ? artisan._id : new mongoose.Types.ObjectId() };
  }
  return {};
}

const listAttendance = asyncHandler(async (req, res) => {
  const query = await attendanceScope(req.user);
  if (req.query.artisan && query.artisan === undefined) query.artisan = req.query.artisan;
  if (req.query.cluster && query.cluster === undefined) query.cluster = req.query.cluster;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const [items, total] = await Promise.all([
    ArtisanAttendance.find(query).populate("artisan", "name").sort({ date: -1 })
      .skip((page - 1) * limit).limit(limit),
    ArtisanAttendance.countDocuments(query),
  ]);
  res.json({
    success: true,
    message: "Attendance records retrieved successfully.",
    data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
  });
});

const recordAttendance = asyncHandler(async (req, res) => {
  const { artisan: artisanId, date: inputDate, status, completedUnits = 0, notes } = req.body || {};
  if (!inputDate || !["PRESENT", "ABSENT", "LEAVE"].includes(status)
      || !Number.isInteger(completedUnits) || completedUnits < 0) {
    throw new AppError("A date, valid attendance status, and non-negative completedUnits are required.", 400);
  }
  const date = new Date(inputDate);
  if (Number.isNaN(date.getTime())) throw new AppError("date must be a valid date.", 400);
  date.setUTCHours(0, 0, 0, 0);

  let artisan;
  if (req.user.role === "ARTISAN") {
    artisan = await Artisan.findOne({ user: req.user._id });
    if (!artisan || (artisanId && String(artisan._id) !== String(artisanId))) {
      throw new AppError("You may only record your own attendance.", 403);
    }
  } else {
    artisan = await Artisan.findById(artisanId);
  }
  if (!artisan) throw new AppError("Artisan not found.", 404);
  if (req.user.role === "CLUSTER_MANAGER" && String(req.user.cluster) !== String(artisan.cluster)) {
    throw new AppError("You may only record attendance in your assigned cluster.", 403);
  }

  const item = await ArtisanAttendance.findOneAndUpdate(
    { artisan: artisan._id, date },
    {
      $set: {
        cluster: artisan.cluster,
        status,
        completedUnits,
        notes,
        recordedBy: req.user._id,
      },
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  res.status(201).json({ success: true, message: "Attendance recorded successfully.", data: { item } });
});

const updateAttendance = asyncHandler(async (req, res) => {
  const doc = await ArtisanAttendance.findById(req.params.id);
  if (!doc) throw new AppError("Attendance record not found.", 404);

  if (req.user.role === "ARTISAN") {
    const artisan = await Artisan.findOne({ user: req.user._id }).select("_id");
    if (!artisan || String(artisan._id) !== String(doc.artisan)) {
      throw new AppError("You may only update your own attendance.", 403);
    }
  } else if (req.user.role === "CLUSTER_MANAGER") {
    if (!req.user.cluster || String(req.user.cluster) !== String(doc.cluster)) {
      throw new AppError("You may only update attendance in your assigned cluster.", 403);
    }
  }

  const { date: inputDate, status, completedUnits, notes } = req.body || {};
  if (status !== undefined) {
    if (!["PRESENT", "ABSENT", "LEAVE"].includes(status)) {
      throw new AppError("Invalid attendance status.", 400);
    }
    doc.status = status;
  }
  if (completedUnits !== undefined) {
    if (!Number.isInteger(completedUnits) || completedUnits < 0) {
      throw new AppError("completedUnits must be a non-negative integer.", 400);
    }
    doc.completedUnits = completedUnits;
  }
  if (inputDate !== undefined) {
    const parsed = new Date(inputDate);
    if (Number.isNaN(parsed.getTime())) throw new AppError("date must be a valid date.", 400);
    parsed.setUTCHours(0, 0, 0, 0);
    doc.date = parsed;
  }
  if (notes !== undefined) {
    doc.notes = notes;
  }

  try {
    await doc.save();
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError("Attendance for this artisan and date already exists.", 409);
    }
    throw err;
  }

  res.json({ success: true, message: "Attendance updated successfully.", data: { item: doc } });
});

module.exports = { listAttendance, recordAttendance, updateAttendance };
