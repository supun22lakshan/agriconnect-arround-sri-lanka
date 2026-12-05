import { apiRequest } from "./api.js";

export function fetchMyReviews() {
  return apiRequest("/reviews/mine");
}

export function createReview(payload) {
  return apiRequest("/reviews", { method: "POST", body: JSON.stringify(payload) });
}

export function fetchFarmerReviews(farmerId) {
  return apiRequest(`/reviews/farmer/${encodeURIComponent(farmerId)}`);
}
