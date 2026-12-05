import mongoose from "mongoose";
import { BidLot, Product, User } from "../models/index.js";

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const publicFields = "farmer product title startingPrice minimumIncrement currentPrice startsAt endsAt status highestBidder bids.amount bids.placedAt createdAt";

function validateTimes(startsAt, endsAt) {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return null;
  if (end <= start || end <= new Date() || start < new Date(Date.now() - 60_000)) return null;
  if (end - start > 14 * 24 * 60 * 60 * 1000) return null;
  return { start, end };
}

export const listBidLots = asyncHandler(async (_req, res) => {
  await BidLot.updateMany({ status: { $in: ["scheduled", "live"] }, endsAt: { $lte: new Date() } }, { $set: { status: "ended" } });
  await BidLot.updateMany({ status: "scheduled", startsAt: { $lte: new Date() }, endsAt: { $gt: new Date() } }, { $set: { status: "live" } });
  const lots = await BidLot.find({ status: { $in: ["scheduled", "live", "ended"] } })
    .select(publicFields).populate("farmer", "name farm.district").populate("product", "title images unit district")
    .populate("highestBidder", "name").sort({ startsAt: -1 }).limit(60).lean();
  res.json({ success: true, lots });
});

export const createBidLot = asyncHandler(async (req, res) => {
  const { productId, title, startingPrice, minimumIncrement, startsAt, endsAt } = req.body || {};
  if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ success: false, message: "Choose a valid product listing." });
  if (typeof title !== "string" || !title.trim() || title.trim().length > 120) return res.status(400).json({ success: false, message: "Auction title is required (maximum 120 characters)." });
  if (![startingPrice, minimumIncrement].every((value) => typeof value === "number" && Number.isFinite(value)) || startingPrice <= 0 || minimumIncrement <= 0 || startingPrice > 1_000_000_000 || minimumIncrement > 100_000_000) {
    return res.status(400).json({ success: false, message: "Enter valid positive starting price and minimum increment." });
  }
  const times = validateTimes(startsAt, endsAt);
  if (!times) return res.status(400).json({ success: false, message: "Choose valid future start and end times within a 14-day auction period." });
  const farmer = await User.findOne({ _id: req.user._id, role: "farmer", farmerVerification: "verified", isActive: true }).select("_id");
  if (!farmer) return res.status(403).json({ success: false, message: "Only verified farmers can create auctions." });
  const product = await Product.findOne({ _id: productId, farmer: farmer._id, status: "available", stockQuantity: { $gt: 0 }, freshnessDate: { $gt: times.end } }).select("_id title");
  if (!product) return res.status(409).json({ success: false, message: "Choose your own available product with freshness extending beyond the auction end." });
  const lot = await BidLot.create({
    farmer: farmer._id, product: product._id, title: title.trim(),
    startingPrice, minimumIncrement, currentPrice: startingPrice,
    startsAt: times.start, endsAt: times.end, status: times.start > new Date() ? "scheduled" : "live",
  });
  res.status(201).json({ success: true, lot });
});

export const placeBid = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid auction identifier." });
  const amount = req.body?.amount;
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) return res.status(400).json({ success: false, message: "Enter a valid bid amount." });
  await BidLot.updateOne({ _id: req.params.id, status: "scheduled", startsAt: { $lte: new Date() }, endsAt: { $gt: new Date() } }, { $set: { status: "live" } });
  await BidLot.updateOne({ _id: req.params.id, status: { $in: ["scheduled", "live"] }, endsAt: { $lte: new Date() } }, { $set: { status: "ended" } });
  const lot = await BidLot.findById(req.params.id).select("farmer product status startsAt endsAt currentPrice minimumIncrement");
  if (!lot) return res.status(404).json({ success: false, message: "Auction not found." });
  if (String(lot.farmer) === String(req.user._id)) return res.status(403).json({ success: false, message: "You cannot bid on your own auction." });
  if (req.user.role !== "customer") return res.status(403).json({ success: false, message: "Only customer accounts can place bids." });
  const now = new Date();
  if (lot.status !== "live" || lot.startsAt > now || lot.endsAt <= now) return res.status(409).json({ success: false, message: "This auction is not currently accepting bids." });
  const productAvailable = await Product.exists({ _id: lot.product, status: "available", stockQuantity: { $gt: 0 }, freshnessDate: { $gt: now } });
  if (!productAvailable) return res.status(409).json({ success: false, message: "The produce listing is no longer available for bidding." });
  const minimum = Number((lot.currentPrice + lot.minimumIncrement).toFixed(2));
  if (amount < minimum) return res.status(400).json({ success: false, message: `Your bid must be at least Rs. ${minimum.toLocaleString("en-LK")}.` });
  const updated = await BidLot.findOneAndUpdate(
    { _id: lot._id, status: "live", startsAt: { $lte: now }, endsAt: { $gt: now }, currentPrice: lot.currentPrice },
    { $set: { currentPrice: amount, highestBidder: req.user._id }, $push: { bids: { bidder: req.user._id, amount, placedAt: now } } },
    { new: true, runValidators: true },
  ).select(publicFields).populate("highestBidder", "name").lean();
  if (!updated) return res.status(409).json({ success: false, message: "Another bid was placed first. Refresh the auction and try again." });
  res.status(201).json({ success: true, lot: updated });
});

export const cancelBidLot = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid auction identifier." });
  const lot = await BidLot.findOneAndUpdate(
    { _id: req.params.id, farmer: req.user._id, status: { $in: ["scheduled", "live"] }, bids: { $size: 0 } },
    { $set: { status: "cancelled" } },
    { new: true },
  ).select(publicFields);
  if (!lot) return res.status(409).json({ success: false, message: "Only your auction with no bids can be cancelled." });
  res.json({ success: true, lot });
});

export const getMyBidLots = asyncHandler(async (req, res) => {
  const lots = await BidLot.find({ farmer: req.user._id }).select(publicFields).populate("product", "title images unit").populate("highestBidder", "name").sort({ createdAt: -1 }).limit(50).lean();
  res.json({ success: true, lots });
});
