import mongoose from "mongoose";
import { User, Product } from "../models/index.js";
import { notifyUser } from "../utils/notifyUser.js";

const safeFarmerFields = "name email phone farm farmerVerification farmerVerificationNote farmerVerificationHistory createdAt";

export async function getAdminOverview(_req, res, next) {
  try {
    const [pendingFarmers, verifiedFarmers, rejectedFarmers, activeUsers, activeProducts] = await Promise.all([
      User.countDocuments({ role: "farmer", farmerVerification: "pending" }),
      User.countDocuments({ role: "farmer", farmerVerification: "verified" }),
      User.countDocuments({ role: "farmer", farmerVerification: "rejected" }),
      User.countDocuments({ isActive: true }),
      Product.countDocuments({ status: "available", stockQuantity: { $gt: 0 }, freshnessDate: { $gt: new Date() } }),
    ]);
    res.json({ success: true, overview: { pendingFarmers, verifiedFarmers, rejectedFarmers, activeUsers, activeProducts } });
  } catch (error) { next(error); }
}

export async function listFarmers(req, res, next) {
  try {
    const status = req.query.status || "pending";
    if (!["pending", "verified", "rejected", "all"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid verification status." });
    }
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const filter = { role: "farmer" };
    if (status !== "all") filter.farmerVerification = status;
    const [farmers, total] = await Promise.all([
      User.find(filter).select(safeFarmerFields).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate("farmerVerificationHistory.reviewedBy", "name email").lean(),
      User.countDocuments(filter),
    ]);
    res.json({ success: true, farmers, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
}

export async function updateFarmerVerification(req, res, next) {
  try {
    const { id } = req.params;
    const { status, note = "" } = req.body || {};
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ success: false, message: "Invalid farmer identifier." });
    if (!["verified", "rejected"].includes(status)) {
      return res.status(400).json({ success: false, message: "Status must be verified or rejected." });
    }
    if (typeof note !== "string" || note.trim().length > 500) {
      return res.status(400).json({ success: false, message: "Review note must be 500 characters or fewer." });
    }
    if (status === "rejected" && !note.trim()) return res.status(400).json({ success: false, message: "Add a short reason before rejecting an application." });
    const farmer = await User.findOneAndUpdate(
      { _id: id, role: "farmer" },
      { $set: { farmerVerification: status, farmerVerificationNote: note.trim(), farmerVerifiedAt: new Date(), farmerVerifiedBy: req.user._id }, $push: { farmerVerificationHistory: { status, note: note.trim(), reviewedAt: new Date(), reviewedBy: req.user._id } } },
      { returnDocument: "after", runValidators: true },
    ).select(safeFarmerFields).lean();
    if (!farmer) return res.status(404).json({ success: false, message: "Farmer account not found." });
    await notifyUser(farmer._id, { type: "verification", title: "Farmer verification updated", message: status === "verified" ? "Your farmer account has been verified. You can now publish produce." : "Your farmer verification was not approved. Please review the administrator note.", link: "/dashboard" });
    res.json({ success: true, farmer });
  } catch (error) { next(error); }
}
