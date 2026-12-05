import { apiRequest } from "./api.js";

export function fetchProducts(filters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  return apiRequest(`/products?${params.toString()}`);
}

export function fetchProduct(id) {
  return apiRequest(`/products/${encodeURIComponent(id)}`);
}
