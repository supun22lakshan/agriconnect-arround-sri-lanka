import { Notification } from "../models/index.js";

export async function notifyUser(user, { type, title, message, link = "" }) {
  try {
    if (!user) return;
    await Notification.create({ user, type, title, message, link });
  } catch (error) {
    // A notification failure must never undo a completed marketplace action.
    console.error("Notification could not be saved:", error.message);
  }
}
