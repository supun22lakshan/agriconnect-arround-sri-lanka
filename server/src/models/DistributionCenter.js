import mongoose from "mongoose";

const distributionCenterSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  district: { type: String, required: true, trim: true, maxlength: 80, index: true },
  address: { type: String, required: true, trim: true, maxlength: 500 },
  location: {
    type: { type: String, enum: ["Point"], default: "Point" },
    coordinates: { type: [Number], required: true },
  },
  phone: { type: String, trim: true, maxlength: 25 },
  openingHours: { type: String, trim: true, maxlength: 300 },
  stockNotice: { type: String, trim: true, maxlength: 1000 },
  lastStockUpdatedAt: { type: Date, default: null },
  officialSourceUrl: { type: String, trim: true, maxlength: 2048 },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });

distributionCenterSchema.index({ location: "2dsphere" });
distributionCenterSchema.index({ district: 1, isActive: 1 });

export default mongoose.model("DistributionCenter", distributionCenterSchema);
