import { apiRequest } from "./api.js";

export function fetchNews(category = "") {
  const query = category ? `?category=${encodeURIComponent(category)}` : "";
  return apiRequest(`/news${query}`);
}
export function fetchAdminNews() { return apiRequest("/news/admin"); }
export function createNews(payload) {
  return apiRequest("/news", { method: "POST", body: JSON.stringify(payload) });
}
export function updateNews(id, payload) {
  return apiRequest(`/news/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
}
export function deleteNews(id) { return apiRequest(`/news/${id}`, { method: "DELETE" }); }
