import mongoose from "mongoose";

const subsidyNewsSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 180 },
  summary: { type: String, required: true, trim: true, maxlength: 1500 },
  content: { type: String, trim: true, maxlength: 12000 },
  category: { type: String, enum: ["fertilizer", "subsidy", "policy", "notice", "other"], default: "other" },
  sourceName: { type: String, required: true, trim: true, maxlength: 160 },
  sourceUrl: { type: String, required: true, trim: true, maxlength: 2048 },
  publishedAt: { type: Date, required: true, index: true },
  expiresAt: { type: Date, default: null },
  languages: {
    en: { title: String, summary: String },
    si: { title: String, summary: String },
    ta: { title: String, summary: String },
  },
  isPublished: { type: Boolean, default: false, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

subsidyNewsSchema.index({ isPublished: 1, publishedAt: -1, expiresAt: 1 });

export default mongoose.model("SubsidyNews", subsidyNewsSchema);
