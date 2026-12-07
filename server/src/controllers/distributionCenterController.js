import mongoose from "mongoose";
import { DistributionCenter } from "../models/index.js";

function validateCenter(body = {}) {
  const errors = [];
  for (const field of ["name", "district", "address"]) {
    if (typeof body[field] !== "string" || !body[field].trim()) errors.push(`${field} is required.`);
  }
  if (body.name?.length > 160 || body.district?.length > 80 || body.address?.length > 500) errors.push("Name, district or address is too long.");
  const coordinates = body.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length !== 2 || !coordinates.every(Number.isFinite)) {
    errors.push("Coordinates must contain longitude and latitude.");
  } else if (coordinates[0] < -180 || coordinates[0] > 180 || coordinates[1] < -90 || coordinates[1] > 90) {
    errors.push("Coordinates are outside valid geographic ranges.");
  }
  if (body.phone != null && (typeof body.phone !== "string" || body.phone.length > 25)) errors.push("Phone number is invalid.");
  if (body.openingHours != null && (typeof body.openingHours !== "string" || body.openingHours.length > 300)) errors.push("Opening hours are too long.");
  if (body.stockNotice != null && (typeof body.stockNotice !== "string" || body.stockNotice.length > 1000)) errors.push("Stock notice is too long.");
  if (body.officialSourceUrl) {
    try { if (new URL(body.officialSourceUrl).protocol !== "https:") errors.push("Official source must use HTTPS."); }
    catch { errors.push("Official source URL is invalid."); }
  }
  return errors;
}

function centerPayload(body) {
  return {
    name: body.name.trim(), district: body.district.trim(), address: body.address.trim(),
    location: { type: "Point", coordinates: body.coordinates.map(Number) },
    phone: (body.phone || "").trim(), openingHours: (body.openingHours || "").trim(),
    stockNotice: (body.stockNotice || "").trim(), officialSourceUrl: (body.officialSourceUrl || "").trim() || undefined,
    lastStockUpdatedAt: body.stockNotice?.trim() ? new Date() : null,
  };
}

export async function listPublicCenters(req, res, next) {
  try {
    const filter = { isActive: true };
    if (req.query.district) filter.district = String(req.query.district).trim();
    const centers = await DistributionCenter.find(filter).select("-__v").sort({ district: 1, name: 1 }).limit(200).lean();
    res.json({ success: true, centers });
  } catch (error) { next(error); }
}

export async function listAdminCenters(_req, res, next) {
  try {
    const centers = await DistributionCenter.find().sort({ district: 1, name: 1 }).limit(300).lean();
    res.json({ success: true, centers });
  } catch (error) { next(error); }
}

export async function createCenter(req, res, next) {
  try {
    const errors = validateCenter(req.body);
    if (errors.length) return res.status(400).json({ success: false, message: errors.join(" ") });
    const center = await DistributionCenter.create(centerPayload(req.body));
    res.status(201).json({ success: true, center });
  } catch (error) { next(error); }
}

export async function updateCenter(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid center identifier." });
    const errors = validateCenter(req.body);
    if (errors.length) return res.status(400).json({ success: false, message: errors.join(" ") });
    const center = await DistributionCenter.findByIdAndUpdate(req.params.id, { $set: centerPayload(req.body) }, { returnDocument: "after", runValidators: true });
    if (!center) return res.status(404).json({ success: false, message: "Center not found." });
    res.json({ success: true, center });
  } catch (error) { next(error); }
}

export async function archiveCenter(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid center identifier." });
    const center = await DistributionCenter.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { returnDocument: "after" });
    if (!center) return res.status(404).json({ success: false, message: "Center not found." });
    res.json({ success: true, message: "Center archived." });
  } catch (error) { next(error); }
}
