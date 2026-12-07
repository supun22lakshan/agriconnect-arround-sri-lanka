import mongoose from "mongoose";
import { Product, SavedProduct, User } from "../models/index.js";

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

export const listSavedProducts = asyncHandler(async (req, res) => {
  const saved = await SavedProduct.find({ customer: req.user._id })
    .sort({ createdAt: -1 })
    .populate({
      path: "product",
      populate: { path: "farmer", select: "name farm.name farm.district farmerVerification isActive" },
    })
    .lean();

  const items = saved.map((entry) => {
    const product = entry.product;
    const farmer = product?.farmer;
    const available = Boolean(
      product &&
      product.status === "available" &&
      product.stockQuantity > 0 &&
      product.freshnessDate > new Date() &&
      farmer?.farmerVerification === "verified" &&
      farmer?.isActive
    );
    return { _id: entry._id, savedAt: entry.createdAt, alerts: { price: entry.priceAlertEnabled, stock: entry.stockAlertEnabled }, product: product ? { ...product, isAvailable: available } : null };
  });
  res.json({ success: true, items });
});

export const saveProduct = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ success: false, message: "Invalid product identifier." });

  const product = await Product.findOne({
    _id: productId,
    status: "available",
    stockQuantity: { $gt: 0 },
    freshnessDate: { $gt: new Date() },
  }).select("_id farmer");
  if (!product) return res.status(404).json({ success: false, message: "This product is no longer available to save." });
  if (String(product.farmer) === String(req.user._id)) return res.status(400).json({ success: false, message: "You cannot save your own listing." });

  const farmer = await User.findOne({ _id: product.farmer, role: "farmer", farmerVerification: "verified", isActive: true }).select("_id");
  if (!farmer) return res.status(404).json({ success: false, message: "This farmer listing is unavailable." });

  try {
    await SavedProduct.create({ customer: req.user._id, product: product._id });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  res.status(200).json({ success: true, saved: true, productId: String(product._id) });
});

export const removeSavedProduct = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ success: false, message: "Invalid product identifier." });
  await SavedProduct.deleteOne({ customer: req.user._id, product: productId });
  res.json({ success: true, saved: false, productId });
});

export const updateSavedProductAlerts = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { price, stock } = req.body || {};
  if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ success: false, message: "Invalid product identifier." });
  if (typeof price !== "boolean" || typeof stock !== "boolean") {
    return res.status(400).json({ success: false, message: "Price and stock alert preferences must be boolean values." });
  }
  const saved = await SavedProduct.findOneAndUpdate(
    { customer: req.user._id, product: productId },
    { $set: { priceAlertEnabled: price, stockAlertEnabled: stock } },
    { returnDocument: "after", runValidators: true },
  ).lean();
  if (!saved) return res.status(404).json({ success: false, message: "Saved product not found." });
  res.json({ success: true, alerts: { price: saved.priceAlertEnabled, stock: saved.stockAlertEnabled } });
});
