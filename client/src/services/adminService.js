import { apiRequest } from "./api.js";

export function fetchAdminOverview() {
  return apiRequest("/admin/overview");
}
export function fetchAdminFarmers(status = "pending") {
  return apiRequest(`/admin/farmers?status=${encodeURIComponent(status)}&limit=50`);
}
export function reviewFarmer(farmerId, status, note = "") {
  return apiRequest(`/admin/farmers/${farmerId}/verification`, {
    method: "PATCH",
    body: JSON.stringify({ status, note }),
  });
}
