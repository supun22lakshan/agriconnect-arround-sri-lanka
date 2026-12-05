import { apiRequest } from "./api.js";

export async function fetchDistributionCenters(district = "") {
  const query = district ? `?district=${encodeURIComponent(district)}` : "";
  return apiRequest(`/centers${query}`);
}
