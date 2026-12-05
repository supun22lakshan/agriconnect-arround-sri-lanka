import { apiRequest } from "./api.js";

export function registerAccount(details) {
  return apiRequest("/auth/register", { method: "POST", body: JSON.stringify(details) });
}

export function loginAccount(credentials) {
  return apiRequest("/auth/login", { method: "POST", body: JSON.stringify(credentials) });
}

export function fetchCurrentUser() {
  return apiRequest("/auth/me");
}

export function logoutAccount() {
  return apiRequest("/auth/logout", { method: "POST" });
}
