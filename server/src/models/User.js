import mongoose from "mongoose";

const farmSchema = new mongoose.Schema({
  name: { type: String, trim: true, maxlength: 120 },
  district: { type: String, trim: true, maxlength: 80 },
  province: { type: String, trim: true, maxlength: 80 },
  location: {
    type: { type: String, enum: ["Point"], default: "Point" },
    coordinates: { type: [Number], default: undefined },
  },
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["farmer", "customer", "admin"], required: true, default: "customer" },
  customerType: { type: String, enum: ["retail", "wholesale"], default: undefined },
  phone: { type: String, trim: true, maxlength: 20 },
  nic: { type: String, trim: true, select: false, maxlength: 12 },
  nicFormatValidatedAt: { type: Date, default: null },
  farm: { type: farmSchema, default: undefined },
  farmerVerification: { type: String, enum: ["pending", "verified", "rejected"], default: "pending" },
  farmerVerificationNote: { type: String, trim: true, maxlength: 500, default: "" },
  farmerVerifiedAt: { type: Date, default: null },
  farmerVerifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  farmerVerificationHistory: [{
    status: { type: String, enum: ["verified", "rejected"], required: true },
    note: { type: String, trim: true, maxlength: 500, default: "" },
    reviewedAt: { type: Date, required: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  }],
  isActive: { type: Boolean, default: true },
  preferredLanguage: { type: String, enum: ["en", "si", "ta"], default: "en" },
}, { timestamps: true });

userSchema.index({ "farm.location": "2dsphere" });
userSchema.index({ role: 1, "farm.district": 1, farmerVerification: 1 });

export default mongoose.model("User", userSchema);
