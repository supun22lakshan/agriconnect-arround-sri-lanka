import { apiRequest } from "./api.js";

export function fetchNotifications() {
  return apiRequest("/notifications?limit=30");
}

export function markNotificationRead(id) {
  return apiRequest("/notifications/" + encodeURIComponent(id) + "/read", { method: "PATCH" });
}

export function markAllNotificationsRead() {
  return apiRequest("/notifications/read-all", { method: "PATCH" });
}
