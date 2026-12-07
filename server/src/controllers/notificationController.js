import mongoose from "mongoose";
import { Notification } from "../models/index.js";

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

export const listNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const [notifications, unreadCount, total] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments({ user: req.user._id, readAt: null }),
    Notification.countDocuments({ user: req.user._id }),
  ]);
  res.json({ success: true, notifications, unreadCount, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid notification identifier." });
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id, readAt: null },
    { $set: { readAt: new Date() } },
    { returnDocument: "after" },
  ).lean();
  if (!notification) {
    const exists = await Notification.exists({ _id: req.params.id, user: req.user._id });
    return res.status(exists ? 200 : 404).json({ success: !!exists, message: exists ? "Already read." : "Notification not found." });
  }
  res.json({ success: true, notification });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany({ user: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
  res.json({ success: true, modifiedCount: result.modifiedCount });
});
