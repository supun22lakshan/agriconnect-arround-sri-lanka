import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
  reviewer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, trim: true, maxlength: 1000 },
}, { timestamps: true });

reviewSchema.index({ order: 1, reviewer: 1 }, { unique: true });
reviewSchema.index({ farmer: 1, createdAt: -1 });

export default mongoose.model("Review", reviewSchema);
