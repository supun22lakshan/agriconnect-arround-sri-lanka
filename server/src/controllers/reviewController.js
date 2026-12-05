import mongoose from "mongoose";
import { Order, Review, User } from "../models/index.js";
import { notifyUser } from "../utils/notifyUser.js";

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

export const createReview = asyncHandler(async (req, res) => {
  const { orderId, rating, comment = "" } = req.body || {};
  if (!mongoose.isValidObjectId(orderId)) return res.status(400).json({ success: false, message: "A valid order identifier is required." });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ success: false, message: "Rating must be a whole number from 1 to 5." });
  if (typeof comment !== "string" || comment.trim().length > 1000) return res.status(400).json({ success: false, message: "Review comment must be 1,000 characters or fewer." });

  const order = await Order.findOne({ _id: orderId, customer: req.user._id, status: "completed" }).select("items customer");
  if (!order) return res.status(404).json({ success: false, message: "Only your completed orders can be reviewed." });
  if (order.items.length !== 1) return res.status(409).json({ success: false, message: "This order cannot be reviewed until its farmer allocation is supported." });
  const farmerId = order.items[0].farmer;
  const farmer = await User.findOne({ _id: farmerId, role: "farmer", isActive: true }).select("_id");
  if (!farmer) return res.status(409).json({ success: false, message: "The farmer account is unavailable." });

  try {
    const review = await Review.create({
      order: order._id,
      reviewer: req.user._id,
      farmer: farmerId,
      rating,
      comment: comment.trim(),
    });
    await notifyUser(farmerId, { type: "review", title: "New verified review", message: "A customer left a " + rating + "-star review for your farm.", link: "/dashboard" });
    return res.status(201).json({ success: true, review });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "You have already reviewed this order." });
    throw error;
  }
});

export const listMyReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ reviewer: req.user._id }).select("order rating comment createdAt").lean();
  res.json({ success: true, reviews });
});

export const listFarmerReviews = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.farmerId)) return res.status(400).json({ success: false, message: "Invalid farmer identifier." });
  const farmer = await User.findOne({ _id: req.params.farmerId, role: "farmer", farmerVerification: "verified", isActive: true }).select("_id");
  if (!farmer) return res.status(404).json({ success: false, message: "Verified farmer not found." });

  const [reviews, aggregate] = await Promise.all([
    Review.find({ farmer: farmer._id }).select("rating comment createdAt").populate("reviewer", "name").sort({ createdAt: -1 }).limit(30).lean(),
    Review.aggregate([{ $match: { farmer: farmer._id } }, { $group: { _id: null, averageRating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } }]),
  ]);
  const summary = aggregate[0] || { averageRating: 0, reviewCount: 0 };
  res.json({ success: true, summary: { averageRating: Number(summary.averageRating.toFixed(1)), reviewCount: summary.reviewCount }, reviews });
});
