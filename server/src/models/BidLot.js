import mongoose from "mongoose";

const bidEntrySchema = new mongoose.Schema({
  bidder: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  amount: { type: Number, required: true, min: 0 },
  placedAt: { type: Date, default: Date.now },
}, { _id: false });

const bidLotSchema = new mongoose.Schema({
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  quantity: { type: Number, required: true, min: 0.001, default: 1 },
  awardedAt: { type: Date, default: null },
  winnerOrder: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  startingPrice: { type: Number, required: true, min: 0 },
  minimumIncrement: { type: Number, required: true, min: 0.01 },
  currentPrice: { type: Number, required: true, min: 0 },
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true, index: true },
  status: { type: String, enum: ["scheduled", "live", "ended", "cancelled"], default: "scheduled", index: true },
  highestBidder: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  bids: { type: [bidEntrySchema], default: [] },
}, { timestamps: true });

bidLotSchema.index({ status: 1, startsAt: 1, endsAt: 1 });

export default mongoose.model("BidLot", bidLotSchema);
