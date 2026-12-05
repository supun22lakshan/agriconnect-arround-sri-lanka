import mongoose from "mongoose";

const savedProductSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  priceAlertEnabled: { type: Boolean, default: true },
  stockAlertEnabled: { type: Boolean, default: true },
}, { timestamps: true });

savedProductSchema.index({ customer: 1, product: 1 }, { unique: true });
savedProductSchema.index({ customer: 1, createdAt: -1 });

export default mongoose.model("SavedProduct", savedProductSchema);
