import { apiRequest } from "./api.js";

export async function fetchDistributionCenters(district = "") {
  const query = district ? `?district=${encodeURIComponent(district)}` : "";
  return apiRequest(`/centers${query}`);
}
export function fetchAdminCenters() {
  return apiRequest("/centers/admin");
}
export function createDistributionCenter(payload) {
  return apiRequest("/centers", { method: "POST", body: JSON.stringify(payload) });
}
export function updateDistributionCenter(id, payload) {
  return apiRequest(`/centers/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
}
export function archiveDistributionCenter(id) {
  return apiRequest(`/centers/${id}`, { method: "DELETE" });
}
