import mongoose from "mongoose";
import { SubsidyNews } from "../models/index.js";

const categories = ["fertilizer", "subsidy", "policy", "notice", "other"];
const validSource = (value) => {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
};

export async function listPublicNews(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(30, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const filter = { isPublished: true, publishedAt: { $lte: new Date() }, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] };
    if (req.query.category && categories.includes(req.query.category)) filter.category = req.query.category;
    const [items, total] = await Promise.all([
      SubsidyNews.find(filter).sort({ publishedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      SubsidyNews.countDocuments(filter),
    ]);
    res.json({ success: true, items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
}

export async function listAdminNews(req, res, next) {
  try {
    const items = await SubsidyNews.find().sort({ createdAt: -1 }).limit(100).populate("createdBy", "name email").lean();
    res.json({ success: true, items });
  } catch (error) { next(error); }
}

function validateNews(body) {
  const errors = [];
  if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 180) errors.push("Title is required (max 180 characters).");
  if (typeof body.summary !== "string" || !body.summary.trim() || body.summary.trim().length > 1500) errors.push("Summary is required (max 1500 characters).");
  if (typeof body.sourceName !== "string" || !body.sourceName.trim() || body.sourceName.trim().length > 160) errors.push("Source name is required.");
  if (typeof body.sourceUrl !== "string" || !validSource(body.sourceUrl)) errors.push("Source URL must be a valid HTTPS link.");
  if (!categories.includes(body.category)) errors.push("Choose a valid notice category.");
  if (!body.publishedAt || Number.isNaN(Date.parse(body.publishedAt))) errors.push("A valid publication date is required.");
  if (body.expiresAt && (Number.isNaN(Date.parse(body.expiresAt)) || Date.parse(body.expiresAt) <= Date.parse(body.publishedAt))) errors.push("Expiry date must be later than publication date.");
  if (body.content != null && (typeof body.content !== "string" || body.content.length > 12000)) errors.push("Content must be 12000 characters or fewer.");
  return errors;
}

export async function createNews(req, res, next) {
  try {
    const errors = validateNews(req.body || {});
    if (errors.length) return res.status(400).json({ success: false, message: errors.join(" ") });
    const item = await SubsidyNews.create({
      title: req.body.title.trim(), summary: req.body.summary.trim(), content: (req.body.content || "").trim(),
      category: req.body.category, sourceName: req.body.sourceName.trim(), sourceUrl: req.body.sourceUrl.trim(),
      publishedAt: new Date(req.body.publishedAt), expiresAt: req.body.expiresAt ? new Date(req.body.expiresAt) : null,
      languages: req.body.languages || {}, isPublished: req.body.isPublished === true, createdBy: req.user._id,
    });
    res.status(201).json({ success: true, item });
  } catch (error) { next(error); }
}

export async function updateNews(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid notice identifier." });
    const errors = validateNews(req.body || {});
    if (errors.length) return res.status(400).json({ success: false, message: errors.join(" ") });
    const item = await SubsidyNews.findByIdAndUpdate(req.params.id, {
      $set: {
        title: req.body.title.trim(), summary: req.body.summary.trim(), content: (req.body.content || "").trim(),
        category: req.body.category, sourceName: req.body.sourceName.trim(), sourceUrl: req.body.sourceUrl.trim(),
        publishedAt: new Date(req.body.publishedAt), expiresAt: req.body.expiresAt ? new Date(req.body.expiresAt) : null,
        languages: req.body.languages || {}, isPublished: req.body.isPublished === true,
      },
    }, { returnDocument: "after", runValidators: true });
    if (!item) return res.status(404).json({ success: false, message: "Notice not found." });
    res.json({ success: true, item });
  } catch (error) { next(error); }
}

export async function deleteNews(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid notice identifier." });
    const item = await SubsidyNews.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Notice not found." });
    res.json({ success: true, message: "Notice deleted." });
  } catch (error) { next(error); }
}
