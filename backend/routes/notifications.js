
import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

import {
  getNotifications,
  getUnreadCount,
  getNotificationById,
  markAsRead,
  markAsUnread,
  markAllAsRead,
  deleteNotification,
  clearReadNotifications,
  clearAllNotifications,
} from "../controllers/notificationController.js";

const router = Router();

// All notification routes require authentication
router.use(requireAuth);

// Retrieve notifications
router.get("/", getNotifications);

// Retrieve unread notification count
router.get("/unread-count", getUnreadCount);

// Mark all notifications as read
router.patch("/read-all", markAllAsRead);

// Clear read notifications
router.delete("/clear-read", clearReadNotifications);

// Clear all notifications
router.delete("/clear-all", clearAllNotifications);

// Retrieve a specific notification
router.get("/:id", getNotificationById);

// Mark notification as read
router.patch("/:id/read", markAsRead);

// Mark notification as unread
router.patch("/:id/unread", markAsUnread);

// Delete a specific notification
router.delete("/:id", deleteNotification);

export default router;
