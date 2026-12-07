import mongoose from "mongoose";
import { Product, Review, User } from "../models/index.js";
import { uploadImageBuffer, deleteImage } from "../services/cloudinaryService.js";
import { notifySavedProductWatchers } from "../utils/notifySavedProductWatchers.js";

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
// Search filters use escaped literal text so query input cannot inject regex operators.
const regexSpecialCharacters = new Set(["\\", "^", "$", ".", "*", "+", "?", "(", ")", "[", "]", "{", "}", "|"]);

function escapeRegex(value) {
  return [...value].map((character) => regexSpecialCharacters.has(character) ? "\\" + character : character).join("");
}

function isFresh(product) {
  return product.freshnessDate && product.freshnessDate.getTime() > Date.now() && product.status === "available" && product.stockQuantity > 0;
}

export const listProducts = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(40, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const customerType = req.query.customerType || "retail";
  const sortKey = req.query.sort || "newest";
  if (!["retail", "wholesale"].includes(customerType)) return res.status(400).json({ success: false, message: "Invalid customer type." });
  if (!["newest", "price_asc", "price_desc", "freshest"].includes(sortKey)) return res.status(400).json({ success: false, message: "Invalid sort option." });

  const keyword = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (keyword.length > 80) return res.status(400).json({ success: false, message: "Search text must be 80 characters or fewer." });
  if (req.query.minStock !== undefined && (!Number.isFinite(Number(req.query.minStock)) || Number(req.query.minStock) < 0)) {
    return res.status(400).json({ success: false, message: "Minimum stock must be a valid non-negative number." });
  }

  const verifiedFarmerIds = await User.find({
    role: "farmer",
    farmerVerification: "verified",
    isActive: true,
  }).distinct("_id");

  const filter = {
    status: "available",
    stockQuantity: { $gt: 0 },
    freshnessDate: { $gt: new Date() },
    farmer: { $in: verifiedFarmerIds },
  };
  if (keyword) {
    const searchPattern = new RegExp(escapeRegex(keyword), "i");
    filter.$or = [{ title: searchPattern }, { description: searchPattern }, { category: searchPattern }, { district: searchPattern }];
  }
  if (req.query.category) {
    const category = String(req.query.category).trim();
    if (category.length > 80) return res.status(400).json({ success: false, message: "Category filter is too long." });
    filter.category = new RegExp("^" + escapeRegex(category) + "$", "i");
  }
  if (req.query.district) {
    const district = String(req.query.district).trim();
    if (district.length > 80) return res.status(400).json({ success: false, message: "District filter is too long." });
    filter.district = new RegExp(escapeRegex(district), "i");
  }
  if (req.query.minStock !== undefined) filter.stockQuantity = { $gt: 0, $gte: Number(req.query.minStock) };
  if (req.query.farmer) {
    if (!mongoose.isValidObjectId(req.query.farmer)) return res.status(400).json({ success: false, message: "Invalid farmer identifier." });
    // Keep the verified/active farmer restriction when a specific farmer is requested.
    filter.farmer = {
      $in: verifiedFarmerIds.filter((id) => String(id) === String(req.query.farmer)),
    };
  }

  const priceField = customerType === "wholesale" ? "wholesalePrice" : "retailPrice";
  if (req.query.minPrice !== undefined || req.query.maxPrice !== undefined) {
    const min = req.query.minPrice === undefined ? undefined : Number(req.query.minPrice);
    const max = req.query.maxPrice === undefined ? undefined : Number(req.query.maxPrice);
    if ((min !== undefined && (!Number.isFinite(min) || min < 0)) || (max !== undefined && (!Number.isFinite(max) || max < 0)) || (min !== undefined && max !== undefined && min > max)) {
      return res.status(400).json({ success: false, message: "Invalid price range." });
    }
    filter[priceField] = {};
    if (min !== undefined) filter[priceField].$gte = min;
    if (max !== undefined) filter[priceField].$lte = max;
  }

  const sort = sortKey === "price_asc" ? { [priceField]: 1, createdAt: -1 } : sortKey === "price_desc" ? { [priceField]: -1, createdAt: -1 } : sortKey === "freshest" ? { freshnessDate: 1 } : { createdAt: -1 };
  const [products, total] = await Promise.all([
    Product.find(filter).populate("farmer", "name farm.name farm.district farmerVerification").sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  const farmerIds = Array.from(new Set(products.map((product) => String(product.farmer?._id || "")).filter(Boolean)))
    .map((id) => new mongoose.Types.ObjectId(id));
  const ratingRows = farmerIds.length ? await Review.aggregate([
    { $match: { farmer: { $in: farmerIds } } },
    { $group: { _id: "$farmer", averageRating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
  ]) : [];
  const ratingByFarmer = new Map(ratingRows.map((row) => [String(row._id), {
    averageRating: Number(row.averageRating.toFixed(1)),
    reviewCount: row.reviewCount,
  }]));
  const productsWithRatings = products.map((product) => ({
    ...product,
    farmerRating: ratingByFarmer.get(String(product.farmer?._id)) || { averageRating: 0, reviewCount: 0 },
  }));
  res.json({ success: true, products: productsWithRatings, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const getProduct = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid product identifier." });
  const product = await Product.findById(req.params.id).populate("farmer", "name farm.name farm.district farmerVerification");
  if (!product || !isFresh(product) || product.farmer?.farmerVerification !== "verified") {
    return res.status(404).json({ success: false, message: "This product is unavailable." });
  }
  res.json({ success: true, product });
});

export const createProduct = asyncHandler(async (req, res) => {
  const farmer = await User.findById(req.user._id).select("farmerVerification role");
  if (!farmer || farmer.role !== "farmer" || farmer.farmerVerification !== "verified") {
    return res.status(403).json({ success: false, message: "Your farmer profile must be verified before publishing products." });
  }
  if (!req.files?.length) return res.status(400).json({ success: false, message: "At least one product photo is required." });

  const uploaded = [];
  try {
    for (const file of req.files) uploaded.push(await uploadImageBuffer(file.buffer));
    const product = await Product.create({ ...req.validatedProduct, farmer: req.user._id, images: uploaded });
    return res.status(201).json({ success: true, product });
  } catch (error) {
    await Promise.allSettled(uploaded.map((image) => deleteImage(image.publicId)));
    throw error;
  }
});

export const updateProduct = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid product identifier." });
  const product = await Product.findOne({ _id: req.params.id, farmer: req.user._id });
  if (!product) return res.status(404).json({ success: false, message: "Product not found." });
  if (product.status !== "available" || product.freshnessDate <= new Date()) {
    return res.status(409).json({ success: false, message: "Only active, unexpired listings can be edited." });
  }

  const previousPrices = { retailPrice: product.retailPrice, wholesalePrice: product.wholesalePrice };
  const previousStock = product.stockQuantity;
  const updates = { ...req.validatedProduct };
  if (req.files?.length) {
    const added = [];
    try {
      for (const file of req.files) added.push(await uploadImageBuffer(file.buffer));
      updates.images = [...product.images, ...added];
    } catch (error) {
      await Promise.allSettled(added.map((image) => deleteImage(image.publicId)));
      throw error;
    }
  }
  Object.assign(product, updates);
  await product.save();
  if (product.retailPrice < previousPrices.retailPrice || product.wholesalePrice < previousPrices.wholesalePrice) {
    await notifySavedProductWatchers(product, "price_drop");
  }
  if (previousStock <= 0 && product.stockQuantity > 0 && product.status === "available") {
    await notifySavedProductWatchers(product, "back_in_stock");
  }
  res.json({ success: true, product });
});

export const updateProductInventory = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid product identifier." });
  const { stockQuantity, lowStockThreshold, reason = "correction", note = "" } = req.body || {};
  if (typeof stockQuantity !== "number" || !Number.isFinite(stockQuantity) || stockQuantity < 0 || stockQuantity > 1000000000) {
    return res.status(400).json({ success: false, message: "Stock quantity must be a non-negative number no greater than 1,000,000,000." });
  }
  if (lowStockThreshold !== undefined && (typeof lowStockThreshold !== "number" || !Number.isFinite(lowStockThreshold) || lowStockThreshold < 0 || lowStockThreshold > 1000000000)) {
    return res.status(400).json({ success: false, message: "Low-stock threshold must be a non-negative number." });
  }
  if (!["restock", "correction", "damaged", "other"].includes(reason)) return res.status(400).json({ success: false, message: "Choose a valid inventory adjustment reason." });
  if (typeof note !== "string" || note.length > 200) return res.status(400).json({ success: false, message: "Inventory note must be 200 characters or fewer." });

  const current = await Product.findOne({ _id: req.params.id, farmer: req.user._id });
  if (!current) return res.status(404).json({ success: false, message: "Product not found." });
  const previousQuantity = current.stockQuantity;
  const threshold = lowStockThreshold === undefined ? current.lowStockThreshold ?? 5 : lowStockThreshold;
  const isFreshListing = current.freshnessDate > new Date();
  let nextStatus = current.status;
  if (["available", "sold_out"].includes(current.status) && isFreshListing) {
    nextStatus = stockQuantity > 0 ? "available" : "sold_out";
  }
  const update = {
    $set: { stockQuantity, lowStockThreshold: threshold, status: nextStatus },
  };
  if (stockQuantity !== previousQuantity) {
    update.$push = {
      inventoryHistory: {
        $each: [{ previousQuantity, newQuantity: stockQuantity, change: stockQuantity - previousQuantity, reason, note: note.trim(), changedAt: new Date() }],
        $slice: -50,
      },
    };
  }
  const updated = await Product.findOneAndUpdate(
    { _id: current._id, farmer: req.user._id, stockQuantity: previousQuantity },
    update,
    { returnDocument: "after", runValidators: true },
  );
  if (!updated) return res.status(409).json({ success: false, message: "Stock was changed in another request. Refresh and try again." });
  if (previousQuantity <= 0 && stockQuantity > 0 && updated.status === "available") {
    await notifySavedProductWatchers(updated, "back_in_stock");
  }
  res.json({ success: true, product: updated });
});

export const hideProduct = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid product identifier." });
  const product = await Product.findOne({ _id: req.params.id, farmer: req.user._id });
  if (!product) return res.status(404).json({ success: false, message: "Product not found." });
  if (product.status !== "available") return res.status(409).json({ success: false, message: "This listing is not active." });
  product.status = "hidden";
  await product.save();
  res.json({ success: true, message: "Product listing hidden." });
});

export const listMyProducts = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const filter = { farmer: req.user._id };
  if (req.query.status && ["draft", "available", "sold_out", "hidden"].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  const [products, total] = await Promise.all([
    Product.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  res.json({
    success: true,
    products,
    summary: {
      total,
      available: await Product.countDocuments({ farmer: req.user._id, status: "available", stockQuantity: { $gt: 0 }, freshnessDate: { $gt: new Date() } }),
      hidden: await Product.countDocuments({ farmer: req.user._id, status: "hidden" }),
      lowStock: await Product.countDocuments({ farmer: req.user._id, status: { $in: ["available", "sold_out"] }, freshnessDate: { $gt: new Date() }, $expr: { $lte: ["$stockQuantity", { $ifNull: ["$lowStockThreshold", 5] }] } }),
      expired: await Product.countDocuments({ farmer: req.user._id, freshnessDate: { $lte: new Date() } }),
    },
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});
