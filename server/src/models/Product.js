import mongoose from "mongoose";

const inventoryMovementSchema = new mongoose.Schema({
  previousQuantity: { type: Number, required: true, min: 0 },
  newQuantity: { type: Number, required: true, min: 0 },
  change: { type: Number, required: true },
  reason: { type: String, enum: ["restock", "correction", "damaged", "other"], required: true },
  note: { type: String, trim: true, maxlength: 200, default: "" },
  changedAt: { type: Date, default: Date.now },
}, { _id: false });

const productSchema = new mongoose.Schema({
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 2000 },
  category: { type: String, required: true, trim: true, maxlength: 80, index: true },
  images: {
    type: [{ url: { type: String, required: true }, publicId: { type: String } }],
    validate: { validator: (items) => items.length > 0, message: "At least one product image is required." },
  },
  stockQuantity: { type: Number, required: true, min: 0 },
  lowStockThreshold: { type: Number, min: 0, default: 5 },
  inventoryHistory: { type: [inventoryMovementSchema], default: [] },
  unit: { type: String, enum: ["kg", "g", "unit", "bag", "crate"], required: true },
  retailPrice: { type: Number, required: true, min: 0 },
  wholesalePrice: { type: Number, required: true, min: 0 },
  wholesaleMinimumQuantity: { type: Number, required: true, min: 1, default: 10 },
  district: { type: String, required: true, trim: true, maxlength: 80, index: true },
  freshnessDate: { type: Date, required: true, index: true },
  status: { type: String, enum: ["draft", "available", "sold_out", "hidden"], default: "available", index: true },
}, { timestamps: true });

productSchema.index({ title: "text", description: "text", category: "text" });
productSchema.index({ status: 1, district: 1, category: 1, freshnessDate: 1, retailPrice: 1 });

export default mongoose.model("Product", productSchema);
