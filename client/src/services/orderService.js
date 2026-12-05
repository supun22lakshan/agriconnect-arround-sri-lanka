import { apiRequest } from "./api.js";

export function createOrder(payload) {
  return apiRequest("/orders", { method: "POST", body: JSON.stringify(payload) });
}

export function fetchMyOrders() {
  return apiRequest("/orders/mine");
}

export function updateOrderStatus(id, status) {
  return apiRequest(`/orders/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function fetchFarmerOrders() {
  return apiRequest("/orders/farmer");
}

export function fetchFarmerSalesSummary() {
  return apiRequest("/orders/farmer/summary");
}
