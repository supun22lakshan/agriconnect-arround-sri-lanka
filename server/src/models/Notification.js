import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: { type: String, enum: ["order", "delivery", "bid", "review", "verification", "price_alert", "stock_alert", "system"], required: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  message: { type: String, required: true, trim: true, maxlength: 300 },
  link: { type: String, trim: true, maxlength: 200, default: "" },
  readAt: { type: Date, default: null },
}, { timestamps: true });

notificationSchema.index({ user: 1, readAt: 1, createdAt: -1 });
export default mongoose.model("Notification", notificationSchema);
