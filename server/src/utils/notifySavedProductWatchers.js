import { SavedProduct } from "../models/index.js";
import { notifyUser } from "./notifyUser.js";

export async function notifySavedProductWatchers(product, event) {
  if (!product?._id || !["price_drop", "back_in_stock"].includes(event)) return;
  try {
    const preference = event === "price_drop" ? "priceAlertEnabled" : "stockAlertEnabled";
    const watchers = await SavedProduct.find({ product: product._id, [preference]: true }).select("customer").lean();
    const uniqueCustomers = [...new Set(watchers.map((entry) => String(entry.customer)))];
    const details = event === "price_drop"
      ? { type: "price_alert", title: "Price dropped on saved produce", message: product.title + " has a lower price now. Retail: Rs. " + Number(product.retailPrice).toLocaleString("en-LK") + " / " + product.unit + "; wholesale: Rs. " + Number(product.wholesalePrice).toLocaleString("en-LK") + " / " + product.unit + ".", link: "/saved" }
      : { type: "stock_alert", title: "Saved produce is back in stock", message: product.title + " is available again with " + product.stockQuantity + " " + product.unit + " in stock.", link: "/saved" };
    await Promise.all(uniqueCustomers.map((customerId) => notifyUser(customerId, details)));
  } catch (error) {
    // Watcher alerts must never interrupt a product or order update.
    console.error("Saved product alerts could not be sent:", error.message);
  }
}
