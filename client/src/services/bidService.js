import { apiRequest } from "./api.js";

export function fetchBidLots() { return apiRequest("/bids"); }
export function fetchMyBidLots() { return apiRequest("/bids/mine"); }
export function createBidLot(payload) { return apiRequest("/bids", { method: "POST", body: JSON.stringify(payload) }); }
export function placeBid(id, amount) { return apiRequest(`/bids/${encodeURIComponent(id)}/bids`, { method: "POST", body: JSON.stringify({ amount }) }); }
export function cancelBidLot(id) { return apiRequest(`/bids/${encodeURIComponent(id)}/cancel`, { method: "PATCH" }); }

export function awardBidLot(id) { return apiRequest(`/bids/${encodeURIComponent(id)}/award`, { method: "POST" }); }
export function checkoutWinningBid(id, payload) { return apiRequest(`/bids/${encodeURIComponent(id)}/checkout`, { method: "POST", body: JSON.stringify(payload) }); }
