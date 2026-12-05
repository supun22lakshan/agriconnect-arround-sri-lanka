import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  titleSnapshot: { type: String, required: true, trim: true },
  quantity: { type: Number, required: true, min: 0.001 },
  unitPrice: { type: Number, required: true, min: 0 },
  unit: { type: String, required: true },
}, { _id: false });

const orderStatusEventSchema = new mongoose.Schema({
  status: { type: String, enum: ["pending", "confirmed", "ready_for_pickup", "in_transit", "completed", "cancelled"], required: true },
  actorRole: { type: String, enum: ["customer", "farmer", "system"], required: true },
  note: { type: String, trim: true, maxlength: 240, default: "" },
  changedAt: { type: Date, default: Date.now },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  auctionLot: { type: mongoose.Schema.Types.ObjectId, ref: "BidLot", default: null },
  items: { type: [orderItemSchema], required: true, validate: (items) => items.length > 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  fulfillmentMethod: { type: String, enum: ["farm_pickup", "delivery"], required: true },
  paymentMethod: { type: String, enum: ["cash_on_delivery", "farm_pickup", "payhere_sandbox"], required: true },
  paymentStatus: { type: String, enum: ["pending", "paid", "failed", "refunded"], default: "pending" },
  status: { type: String, enum: ["pending", "confirmed", "ready_for_pickup", "in_transit", "completed", "cancelled"], default: "pending", index: true },
  statusHistory: { type: [orderStatusEventSchema], default: [] },
  pickupNote: { type: String, trim: true, maxlength: 500 },
  deliveryDetails: {
    providerName: { type: String, trim: true, maxlength: 100 },
    contact: { type: String, trim: true, maxlength: 40 },
    trackingReference: { type: String, trim: true, maxlength: 100 },
    estimatedDeliveryAt: { type: Date, default: null },
    note: { type: String, trim: true, maxlength: 300 },
    updatedAt: { type: Date, default: null },
  },
  completedAt: { type: Date, default: null },
}, { timestamps: true });

orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ auctionLot: 1 }, { unique: true, partialFilterExpression: { auctionLot: { $type: "objectId" } } });
orderSchema.index({ "items.farmer": 1, status: 1, createdAt: -1 });

export default mongoose.model("Order", orderSchema);
