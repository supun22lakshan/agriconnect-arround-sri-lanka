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


export function fetchMyProducts(filters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  return apiRequest(`/products/mine?${params.toString()}`);
}

export function createProduct(formData) {
  return apiRequest("/products", { method: "POST", body: formData });
}

export function updateProduct(id, formData) {
  return apiRequest(`/products/${encodeURIComponent(id)}`, { method: "PATCH", body: formData });
}

export function hideProduct(id) {
  return apiRequest(`/products/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function updateProductInventory(id, payload) {
  return apiRequest(`/products/${encodeURIComponent(id)}/inventory`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
