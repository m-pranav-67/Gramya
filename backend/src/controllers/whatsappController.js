const Artisan = require("../models/Artisan");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const TEMPLATES = [
  {
    id: "cluster-meeting",
    title: "Cluster meeting",
    body: "Namaste! Our cluster meeting is scheduled for tomorrow at 10:00 AM at the cluster center. Please attend on time.",
  },
  {
    id: "training-schedule",
    title: "Training schedule",
    body: "Namaste! A new craft quality & skill training session is scheduled this week. Please confirm your availability.",
  },
  {
    id: "material-distribution",
    title: "Material distribution",
    body: "Namaste! Raw materials for your upcoming production tasks are ready for pickup at the cluster center.",
  },
  {
    id: "production-deadline",
    title: "Production deadline",
    body: "Namaste! Friendly reminder to update your completed task units before the upcoming order deadline.",
  },
  {
    id: "payment-update",
    title: "Payment update",
    body: "Namaste! Your recent production earnings have been reviewed. Please check your Gramya Earnings page for status.",
  },
  {
    id: "general-announcement",
    title: "General announcement",
    body: "Namaste! Important update from your Gramya Cluster Manager:",
  },
];

function normalizeIndianPhone(raw) {
  if (!raw || typeof raw !== "string") return { normalizedPhone: null, isValidPhone: false };
  const digits = raw.replace(/[\s\-().+]/g, "");
  if (/^[6-9]\d{9}$/.test(digits)) {
    return { normalizedPhone: `91${digits}`, isValidPhone: true };
  }
  if (/^91[6-9]\d{9}$/.test(digits)) {
    return { normalizedPhone: digits, isValidPhone: true };
  }
  return { normalizedPhone: null, isValidPhone: false };
}

const listRecipients = asyncHandler(async (req, res) => {
  const query = { isActive: { $ne: false } };
  if (req.user.role === "CLUSTER_MANAGER") {
    if (!req.user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
    query.cluster = req.user.cluster;
  }
  const artisans = await Artisan.find(query)
    .populate("cluster", "name")
    .select("name phone cluster")
    .sort({ name: 1 })
    .lean();

  const items = artisans.map((a) => {
    const { normalizedPhone, isValidPhone } = normalizeIndianPhone(a.phone);
    return {
      _id: a._id,
      name: a.name,
      phone: a.phone || "",
      normalizedPhone,
      isValidPhone,
      clusterName: a.cluster?.name || "Unassigned",
    };
  });

  res.json({ success: true, data: { items } });
});

const listTemplates = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { items: TEMPLATES } });
});

module.exports = { listRecipients, listTemplates, normalizeIndianPhone };
