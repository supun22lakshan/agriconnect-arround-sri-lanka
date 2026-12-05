import mongoose from "mongoose";

const cropAnalyticsSchema = new mongoose.Schema({
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  crop: { type: String, required: true, trim: true, maxlength: 100, index: true },
  season: { type: String, enum: ["maha", "yala", "other"], required: true },
  cultivatedArea: { type: Number, min: 0 },
  areaUnit: { type: String, enum: ["acre", "hectare"], default: "acre" },
  actualSales: { type: Number, min: 0, default: null },
  actualCosts: { type: Number, min: 0, default: null },
  estimatedMarketPrice: { type: Number, min: 0, default: null },
  estimatedDemandIndex: { type: Number, min: 0, max: 100, default: null },
  dataPeriodStart: { type: Date, required: true },
  dataPeriodEnd: { type: Date, required: true },
  dataSource: { type: String, enum: ["platform_orders", "official_market_data", "farmer_estimate"], required: true },
  sourceNote: { type: String, trim: true, maxlength: 500 },
}, { timestamps: true });

cropAnalyticsSchema.index({ farmer: 1, crop: 1, season: 1, dataPeriodStart: -1 });

export default mongoose.model("CropAnalytics", cropAnalyticsSchema);
