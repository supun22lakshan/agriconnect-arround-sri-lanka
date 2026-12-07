import mongoose from "mongoose";
import { BidLot, Order, Product, User } from "../models/index.js";
import { notifyUser } from "../utils/notifyUser.js";

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const publicFields = "farmer product quantity title startingPrice minimumIncrement currentPrice startsAt endsAt status highestBidder bids.amount bids.placedAt awardedAt winnerOrder createdAt";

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
  const { productId, title, quantity, startingPrice, minimumIncrement, startsAt, endsAt } = req.body || {};
  if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ success: false, message: "Choose a valid product listing." });
  if (typeof title !== "string" || !title.trim() || title.trim().length > 120) return res.status(400).json({ success: false, message: "Auction title is required (maximum 120 characters)." });
  if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) return res.status(400).json({ success: false, message: "Enter a valid auction quantity." });
  if (![startingPrice, minimumIncrement].every((value) => typeof value === "number" && Number.isFinite(value)) || startingPrice <= 0 || minimumIncrement <= 0 || startingPrice > 1_000_000_000 || minimumIncrement > 100_000_000) {
    return res.status(400).json({ success: false, message: "Enter valid positive starting price and minimum increment." });
  }
  const times = validateTimes(startsAt, endsAt);
  if (!times) return res.status(400).json({ success: false, message: "Choose valid future start and end times within a 14-day auction period." });
  const farmer = await User.findOne({ _id: req.user._id, role: "farmer", farmerVerification: "verified", isActive: true }).select("_id");
  if (!farmer) return res.status(403).json({ success: false, message: "Only verified farmers can create auctions." });
  const product = await Product.findOne({ _id: productId, farmer: farmer._id, status: "available", stockQuantity: { $gt: 0 }, freshnessDate: { $gt: times.end } }).select("_id title stockQuantity");
  if (!product || quantity > product.stockQuantity) return res.status(409).json({ success: false, message: "Choose your own available product, enter a quantity within current stock, and ensure freshness extends beyond the auction end." });
  const lot = await BidLot.create({
    farmer: farmer._id, product: product._id, quantity, title: title.trim(),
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
    { returnDocument: "after", runValidators: true },
  ).select(publicFields).populate("highestBidder", "name").lean();
  if (!updated) return res.status(409).json({ success: false, message: "Another bid was placed first. Refresh the auction and try again." });
  await notifyUser(lot.farmer, { type: "bid", title: "New auction bid", message: "A customer placed a new bid of Rs. " + amount.toLocaleString("en-LK") + ".", link: "/#live-bidding" });
  res.status(201).json({ success: true, lot: updated });
});

export const cancelBidLot = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid auction identifier." });
  const lot = await BidLot.findOneAndUpdate(
    { _id: req.params.id, farmer: req.user._id, status: { $in: ["scheduled", "live"] }, bids: { $size: 0 } },
    { $set: { status: "cancelled" } },
    { returnDocument: "after" },
  ).select(publicFields);
  if (!lot) return res.status(409).json({ success: false, message: "Only your auction with no bids can be cancelled." });
  res.json({ success: true, lot });
});

export const getMyBidLots = asyncHandler(async (req, res) => {
  const lots = await BidLot.find({ farmer: req.user._id }).select(publicFields).populate("product", "title images unit").populate("highestBidder", "name").sort({ createdAt: -1 }).limit(50).lean();
  res.json({ success: true, lots });
});


export const awardBidLot = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid auction identifier." });
  await BidLot.updateOne({ _id: req.params.id, status: { $in: ["scheduled", "live"] }, endsAt: { $lte: new Date() } }, { $set: { status: "ended" } });
  const lot = await BidLot.findOneAndUpdate(
    { _id: req.params.id, farmer: req.user._id, status: "ended", highestBidder: { $ne: null }, awardedAt: null, winnerOrder: null },
    { $set: { awardedAt: new Date() } }, { returnDocument: "after" },
  ).select(publicFields).populate("highestBidder", "name");
  if (!lot) return res.status(409).json({ success: false, message: "Only the owner can confirm an ended auction that has bids and has not already been awarded." });
  res.json({ success: true, lot, message: "Winner confirmed. The highest bidder can now create the order." });
});

export const checkoutWinningBid = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid auction identifier." });
  const { fulfillmentMethod, paymentMethod, pickupNote = "" } = req.body || {};
  if (!["farm_pickup", "delivery"].includes(fulfillmentMethod)) return res.status(400).json({ success: false, message: "Choose farm pickup or delivery." });
  if (!["cash_on_delivery", "farm_pickup"].includes(paymentMethod) || ((fulfillmentMethod === "farm_pickup") !== (paymentMethod === "farm_pickup"))) return res.status(400).json({ success: false, message: "Farm pickup uses payment at pickup; delivery uses cash on delivery." });
  if (typeof pickupNote !== "string" || pickupNote.length > 500) return res.status(400).json({ success: false, message: "Order note must be 500 characters or fewer." });
  const customer = await User.findOne({ _id: req.user._id, role: "customer", isActive: true }).select("_id");
  if (!customer) return res.status(403).json({ success: false, message: "An active customer account is required." });
  const session = await mongoose.startSession();
  let orderId;
  try {
    await session.withTransaction(async () => {
      const lot = await BidLot.findOne({ _id: req.params.id, highestBidder: customer._id, status: "ended", awardedAt: { $ne: null }, winnerOrder: null }).session(session);
      if (!lot) { const error = new Error("Only the confirmed highest bidder can checkout, and each auction can create one order."); error.status = 409; throw error; }
      const product = await Product.findOne({ _id: lot.product, farmer: lot.farmer, status: "available", freshnessDate: { $gt: new Date() }, stockQuantity: { $gte: lot.quantity } }).session(session);
      if (!product) { const error = new Error("The produce is no longer available in the required quantity. Contact the farmer before making other arrangements."); error.status = 409; throw error; }
      const farmer = await User.findOne({ _id: lot.farmer, role: "farmer", farmerVerification: "verified", isActive: true }).session(session);
      if (!farmer) { const error = new Error("The farmer is not currently verified."); error.status = 409; throw error; }
      const updated = await Product.findOneAndUpdate(
        { _id: product._id, status: "available", freshnessDate: { $gt: new Date() }, stockQuantity: { $gte: lot.quantity } },
        [{ $set: { stockQuantity: { $subtract: ["$stockQuantity", lot.quantity] }, status: { $cond: [{ $eq: [{ $subtract: ["$stockQuantity", lot.quantity] }, 0] }, "sold_out", "available"] } } }],
        { returnDocument: "after", session, updatePipeline: true },
      );
      if (!updated) { const error = new Error("Stock changed during checkout. Refresh and contact the farmer."); error.status = 409; throw error; }
      const [order] = await Order.create([{
        customer: customer._id, auctionLot: lot._id,
        items: [{ product: product._id, farmer: lot.farmer, titleSnapshot: product.title, quantity: lot.quantity, unitPrice: lot.currentPrice, unit: product.unit }],
        totalAmount: Number((lot.quantity * lot.currentPrice).toFixed(2)),
        fulfillmentMethod, paymentMethod, paymentStatus: "pending", status: "pending", statusHistory: [{ status: "pending", actorRole: "customer", note: "Winning bid order placed" }], pickupNote: pickupNote.trim(),
      }], { session });
      const lockedLot = await BidLot.updateOne({ _id: lot._id, winnerOrder: null, awardedAt: { $ne: null } }, { $set: { winnerOrder: order._id } }, { session });
      if (lockedLot.modifiedCount !== 1) { const error = new Error("This auction has already been checked out."); error.status = 409; throw error; }
      orderId = order._id;
    });
  } finally { await session.endSession(); }
  const order = await Order.findById(orderId).select("customer auctionLot items totalAmount fulfillmentMethod paymentMethod paymentStatus status statusHistory pickupNote deliveryDetails createdAt").lean();
  await notifyUser(order.items[0].farmer, { type: "order", title: "Winning bid checkout", message: "The winning bidder has placed an order for your auction lot.", link: "/orders" });
  res.status(201).json({ success: true, order });
});
