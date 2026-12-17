const crypto = require("crypto");
const Artisan = require("../models/Artisan");
const Review = require("../models/Review");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

async function ensureReviewToken(artisan) {
  if (artisan.reviewToken) return artisan.reviewToken;
  artisan.reviewToken = crypto.randomBytes(12).toString("base64url");
  await artisan.save();
  return artisan.reviewToken;
}

function summarizeReviews(reviews) {
  const totalReviews = reviews.length;
  const sum = reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0);
  const averageRating = totalReviews ? Number((sum / totalReviews).toFixed(1)) : 0;
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const r of reviews) {
    const k = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0)));
    distribution[k] = (distribution[k] || 0) + 1;
  }
  return { averageRating, totalReviews, distribution };
}

const getPublicArtisanInfo = asyncHandler(async (req, res) => {
  const token = String(req.params.token || "").trim();
  if (!token) throw new AppError("Review token is required.", 400);
  const artisan = await Artisan.findOne({ reviewToken: token, isActive: { $ne: false } })
    .populate("cluster", "name")
    .select("name skills cluster")
    .lean();
  if (!artisan) throw new AppError("Artisan review page not found.", 404);

  const reviews = await Review.find({ artisan: artisan._id }).select("rating").lean();
  const { averageRating, totalReviews } = summarizeReviews(reviews);

  res.json({
    success: true,
    data: {
      artisan: {
        name: artisan.name,
        skills: artisan.skills || [],
        clusterName: artisan.cluster?.name || null,
      },
      averageRating,
      totalReviews,
    },
  });
});

const submitPublicReview = asyncHandler(async (req, res) => {
  const token = String(req.params.token || "").trim();
  if (!token) throw new AppError("Review token is required.", 400);
  const artisan = await Artisan.findOne({ reviewToken: token, isActive: { $ne: false } });
  if (!artisan) throw new AppError("Artisan review page not found.", 404);

  const { rating, comment, customerName } = req.body || {};
  const numRating = Number(rating);
  if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
    throw new AppError("Rating must be an integer between 1 and 5.", 400);
  }
  const cleanComment = typeof comment === "string" ? comment.trim() : "";
  if (cleanComment.length < 3 || cleanComment.length > 1000) {
    throw new AppError("Feedback comment must be between 3 and 1000 characters.", 400);
  }
  const cleanCustomer = typeof customerName === "string" && customerName.trim()
    ? customerName.trim().slice(0, 100)
    : "Verified Customer";

  const review = await Review.create({
    artisan: artisan._id,
    cluster: artisan.cluster,
    rating: numRating,
    comment: cleanComment,
    customerName: cleanCustomer,
  });

  res.status(201).json({
    success: true,
    message: "Thank you for your feedback!",
    data: {
      review: {
        rating: review.rating,
        comment: review.comment,
        customerName: review.customerName,
        createdAt: review.createdAt,
      },
    },
  });
});

const getMyReviews = asyncHandler(async (req, res) => {
  const artisan = await Artisan.findOne({ user: req.user._id });
  if (!artisan) throw new AppError("No artisan profile linked to your account.", 404);
  const reviewToken = await ensureReviewToken(artisan);
  const reviews = await Review.find({ artisan: artisan._id })
    .select("rating comment customerName createdAt")
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  const summary = summarizeReviews(reviews);
  res.json({
    success: true,
    data: { reviewToken, ...summary, reviews },
  });
});

const getClusterReviews = asyncHandler(async (req, res) => {
  const query = {};
  if (req.user.role === "CLUSTER_MANAGER") {
    if (!req.user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
    query.cluster = req.user.cluster;
  }
  const reviews = await Review.find(query)
    .populate("artisan", "name reviewToken")
    .select("artisan rating comment customerName createdAt")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  const summary = summarizeReviews(reviews);
  res.json({
    success: true,
    data: { ...summary, reviews },
  });
});

module.exports = { getPublicArtisanInfo, submitPublicReview, getMyReviews, getClusterReviews };
