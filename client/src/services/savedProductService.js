import { apiRequest } from "./api.js";

export function fetchSavedProducts() {
  return apiRequest("/saved-products");
}

export function saveProduct(id) {
  return apiRequest(`/saved-products/${encodeURIComponent(id)}`, { method: "POST" });
}

export function removeSavedProduct(id) {
  return apiRequest(`/saved-products/${encodeURIComponent(id)}`, { method: "DELETE" });
}
