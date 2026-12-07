import mongoose from "mongoose";
import { Order, Product, User } from "../models/index.js";
import { notifyUser } from "../utils/notifyUser.js";
import { notifySavedProductWatchers } from "../utils/notifySavedProductWatchers.js";

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

const orderFields = "customer items totalAmount fulfillmentMethod paymentMethod paymentStatus status pickupNote deliveryDetails completedAt statusHistory createdAt updatedAt";

export const createOrder = asyncHandler(async (req, res) => {
  const { productId, quantity, fulfillmentMethod, paymentMethod, pickupNote = "" } = req.body || {};
  if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ success: false, message: "A valid product identifier is required." });
  if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) {
    return res.status(400).json({ success: false, message: "Quantity must be a positive number." });
  }
  if (!["farm_pickup", "delivery"].includes(fulfillmentMethod)) return res.status(400).json({ success: false, message: "Choose farm pickup or delivery." });
  if (!["cash_on_delivery", "farm_pickup"].includes(paymentMethod)) {
    return res.status(400).json({ success: false, message: "Only cash on delivery or payment at farm pickup is currently available." });
  }
  if ((fulfillmentMethod === "farm_pickup") !== (paymentMethod === "farm_pickup")) {
    return res.status(400).json({ success: false, message: "Farm-pickup payment must be used with farm pickup; delivery orders use cash on delivery." });
  }
  if (typeof pickupNote !== "string" || pickupNote.length > 500) return res.status(400).json({ success: false, message: "Pickup note must be 500 characters or fewer." });

  const customer = await User.findById(req.user._id).select("role customerType isActive");
  if (!customer || customer.role !== "customer" || !customer.isActive || !customer.customerType) {
    return res.status(403).json({ success: false, message: "An active customer account is required to place an order." });
  }

  const session = await mongoose.startSession();
  let createdOrder;
  try {
    await session.withTransaction(async () => {
      const product = await Product.findOne({
        _id: productId,
        status: "available",
        freshnessDate: { $gt: new Date() },
        stockQuantity: { $gte: quantity },
      }).session(session);
      if (!product) {
        const error = new Error("This listing is unavailable or does not have enough stock.");
        error.status = 409;
        throw error;
      }
      if (String(product.farmer) === String(customer._id)) {
        const error = new Error("You cannot place an order for your own listing.");
        error.status = 400;
        throw error;
      }
      const farmer = await User.findOne({ _id: product.farmer, role: "farmer", farmerVerification: "verified", isActive: true }).session(session);
      if (!farmer) {
        const error = new Error("This farmer is not currently verified.");
        error.status = 409;
        throw error;
      }
      if (customer.customerType === "wholesale" && quantity < product.wholesaleMinimumQuantity) {
        const error = new Error(`Wholesale orders require at least ${product.wholesaleMinimumQuantity} ${product.unit}.`);
        error.status = 400;
        throw error;
      }
      const unitPrice = customer.customerType === "wholesale" ? product.wholesalePrice : product.retailPrice;
      const updated = await Product.findOneAndUpdate(
        { _id: product._id, status: "available", freshnessDate: { $gt: new Date() }, stockQuantity: { $gte: quantity } },
        [{ $set: { stockQuantity: { $subtract: ["$stockQuantity", quantity] }, status: { $cond: [{ $eq: [{ $subtract: ["$stockQuantity", quantity] }, 0] }, "sold_out", "available"] } } }],
        { returnDocument: "after", session, updatePipeline: true },
      );
      if (!updated) {
        const error = new Error("Stock changed while placing the order. Please refresh and try again.");
        error.status = 409;
        throw error;
      }
      const [order] = await Order.create([{
        customer: customer._id,
        items: [{ product: product._id, farmer: product.farmer, titleSnapshot: product.title, quantity, unitPrice, unit: product.unit }],
        totalAmount: Number((quantity * unitPrice).toFixed(2)),
        fulfillmentMethod,
        paymentMethod,
        paymentStatus: "pending",
        status: "pending",
        statusHistory: [{ status: "pending", actorRole: "customer", note: "Order placed" }],
        pickupNote: pickupNote.trim(),
      }], { session });
      createdOrder = order;
    });
  } finally {
    await session.endSession();
  }
  const order = await Order.findById(createdOrder._id).select(orderFields).populate("customer", "name email").lean();
  await notifyUser(createdOrder.items[0].farmer, { type: "order", title: "New order received", message: "A customer placed an order for " + createdOrder.items[0].titleSnapshot + ".", link: "/orders" });
  res.status(201).json({ success: true, order });
});

export const listCustomerOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ customer: req.user._id }).select(orderFields).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ success: true, orders });
});

export const listFarmerOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ "items.farmer": req.user._id }).select(orderFields).populate("customer", "name phone").sort({ createdAt: -1 }).limit(50).lean();
  res.json({ success: true, orders });
});

export const getFarmerSalesSummary = asyncHandler(async (req, res) => {
  const farmerId = new mongoose.Types.ObjectId(req.user._id);
  const perOrder = await Order.aggregate([
    { $match: { "items.farmer": farmerId } },
    { $unwind: "$items" },
    { $match: { "items.farmer": farmerId } },
    { $group: {
      _id: "$_id",
      status: { $first: "$status" },
      paymentStatus: { $first: "$paymentStatus" },
      createdAt: { $first: "$createdAt" },
      value: { $sum: { $multiply: ["$items.quantity", "$items.unitPrice"] } },
    } },
  ]);

  const summary = perOrder.reduce((result, order) => {
    result.totalOrders += 1;
    if (["pending", "confirmed", "ready_for_pickup", "in_transit"].includes(order.status)) result.activeOrders += 1;
    if (order.status === "completed") {
      result.completedOrders += 1;
      result.completedOrderValue += order.value;
    }
    if (order.status === "cancelled") result.cancelledOrders += 1;
    else result.orderValue += order.value;
    if (order.paymentStatus === "paid" && order.status !== "cancelled") result.paidRevenue += order.value;
    if (order.paymentStatus === "pending" && order.status !== "cancelled") result.pendingPaymentValue += order.value;
    return result;
  }, {
    totalOrders: 0, activeOrders: 0, completedOrders: 0, cancelledOrders: 0,
    orderValue: 0, completedOrderValue: 0, paidRevenue: 0, pendingPaymentValue: 0,
  });

  const start = new Date();
  start.setDate(1);
  start.setMonth(start.getMonth() - 5);
  start.setHours(0, 0, 0, 0);
  const monthly = await Order.aggregate([
    { $match: { "items.farmer": farmerId, status: "completed", createdAt: { $gte: start } } },
    { $unwind: "$items" },
    { $match: { "items.farmer": farmerId } },
    { $group: {
      _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
      value: { $sum: { $multiply: ["$items.quantity", "$items.unitPrice"] } },
      orders: { $addToSet: "$_id" },
    } },
    { $project: { _id: 0, month: "$_id", value: 1, orders: { $size: "$orders" } } },
    { $sort: { month: 1 } },
  ]);

  const rounded = Object.fromEntries(
    ["orderValue", "completedOrderValue", "paidRevenue", "pendingPaymentValue"]
      .map((key) => [key, Number(summary[key].toFixed(2))]),
  );
  res.json({ success: true, summary: { ...summary, ...rounded }, monthly });
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid order identifier." });
  const { status } = req.body || {};
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: "Order not found." });

  const isCustomer = String(order.customer) === String(req.user._id);
  const isFarmer = order.items.length === 1 && String(order.items[0].farmer) === String(req.user._id);
  const allowed = isFarmer
    ? { pending: ["confirmed", "cancelled"], confirmed: ["ready_for_pickup", "in_transit", "cancelled"] }
    : isCustomer ? { pending: ["cancelled"], ready_for_pickup: ["completed"], in_transit: ["completed"] } : {};
  if (!allowed[order.status]?.includes(status)) return res.status(403).json({ success: false, message: "This account cannot make that order status change." });

  let productReturnedToStock = false;
  if (status === "cancelled") {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const current = await Order.findOne({ _id: order._id, status: order.status }).session(session);
        if (!current) {
          const error = new Error("Order status changed. Refresh and try again.");
          error.status = 409;
          throw error;
        }
        const productBeforeRestore = await Product.findById(current.items[0].product).session(session);
        await Product.updateOne(
          { _id: current.items[0].product },
          { $inc: { stockQuantity: current.items[0].quantity } },
          { session },
        );
        const canRestoreListing = productBeforeRestore?.status === "sold_out" && productBeforeRestore.freshnessDate > new Date();
        await Product.updateOne(
          { _id: current.items[0].product, status: "sold_out", freshnessDate: { $gt: new Date() } },
          { $set: { status: "available" } },
          { session },
        );
        productReturnedToStock = canRestoreListing;
        current.status = "cancelled";
        current.statusHistory.push({ status: "cancelled", actorRole: req.user.role, note: "Order cancelled" });
        await current.save({ session });
      });
    } finally {
      await session.endSession();
    }
  } else {
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: order.status },
      { $set: { status, ...(status === "completed" ? { completedAt: new Date() } : {}) }, $push: { statusHistory: { status, actorRole: req.user.role, note: status === "completed" ? "Customer confirmed receipt" : status === "confirmed" ? "Farmer confirmed order" : status === "in_transit" ? "Order dispatched" : "Order ready for pickup" } } },
      { returnDocument: "after", runValidators: true },
    );
    if (!updated) return res.status(409).json({ success: false, message: "Order status changed. Refresh and try again." });
  }
  if (productReturnedToStock) {
    const restoredProduct = await Product.findById(order.items[0].product).lean();
    if (restoredProduct?.status === "available" && restoredProduct.stockQuantity > 0) await notifySavedProductWatchers(restoredProduct, "back_in_stock");
  }
  await notifyUser(isFarmer ? order.customer : order.items[0].farmer, { type: "order", title: "Order status updated", message: "Your order status changed to " + status.replaceAll("_", " ") + ".", link: "/orders" });
  res.json({ success: true, order: await Order.findById(order._id).select(orderFields).lean() });
});


export const updateDeliveryDetails = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid order identifier." });
  const { providerName = "", contact = "", trackingReference = "", estimatedDeliveryAt = null, note = "" } = req.body || {};
  for (const [value, max, label] of [[providerName,100,"Delivery provider"],[contact,40,"Contact"],[trackingReference,100,"Tracking reference"],[note,300,"Delivery note"]]) {
    if (typeof value !== "string" || value.length > max) return res.status(400).json({ success: false, message: label + " is invalid or too long." });
  }
  let eta = null;
  if (estimatedDeliveryAt !== null && estimatedDeliveryAt !== "") {
    eta = new Date(estimatedDeliveryAt);
    if (Number.isNaN(eta.getTime()) || eta <= new Date() || eta > new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)) {
      return res.status(400).json({ success: false, message: "Estimated delivery must be a future date within 90 days." });
    }
  }
  if (![providerName,contact,trackingReference,note].some((value)=>value.trim()) && !eta) {
    return res.status(400).json({ success: false, message: "Add at least one delivery detail." });
  }
  const order = await Order.findOne({ _id: req.params.id, "items.farmer": req.user._id, fulfillmentMethod: "delivery", status: { $in: ["confirmed","in_transit"] } });
  if (!order) return res.status(404).json({ success: false, message: "Only the owning farmer can update delivery details for a confirmed delivery order." });
  order.deliveryDetails = {
    providerName: providerName.trim(),
    contact: contact.trim(),
    trackingReference: trackingReference.trim(),
    estimatedDeliveryAt: eta,
    note: note.trim(),
    updatedAt: new Date(),
  };
  await order.save();
  await notifyUser(order.customer, { type: "delivery", title: "Delivery details updated", message: "The farmer updated the delivery information for your order.", link: "/orders" });
  res.json({ success: true, order: await Order.findById(order._id).select(orderFields).lean() });
});
