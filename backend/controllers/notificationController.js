
import mongoose from "mongoose";
import Notification from "../models/Notification.js";

// Validate MongoDB ObjectId
function isValidId(id) {
  return (
    typeof id === "string" &&
    mongoose.isValidObjectId(id)
  );
}

// Supported notification categories
const NOTIFICATION_TYPES = [
  "habit_reminder",
  "missed_habit",
  "morning_motivation",
  "achievement",
  "friend_request",
  "challenge",
  "system",
];

// Exclude expired notifications
function activeNotifications(userId) {
  return {
    user: userId,
    $or: [
      { expiresAt: null },
      { expiresAt: { $gt: new Date() } },
    ],
  };
}

// Centralized error handling
function handleError(res, error) {
  console.error(
    "Notification controller error:",
    error.message
  );

  if (error.name === "ValidationError") {
    return res.status(400).json({
      message: Object.values(error.errors)
        .map((item) => item.message)
        .join(" "),
    });
  }

  return res.status(500).json({
    message:
      "Unable to process notification request. Please try again.",
  });
}

// GET /api/notifications
// Retrieve notifications with pagination and filters
export const getNotifications = async (req, res) => {
  try {
    const {
      page = "1",
      limit = "20",
      filter = "all",
      type,
    } = req.query;

    const pageNumber = Number(page);
    const pageSize = Number(limit);

    if (
      !Number.isSafeInteger(pageNumber) ||
      pageNumber < 1 ||
      pageNumber > 10000 ||
      !Number.isSafeInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > 100
    ) {
      return res.status(400).json({
        message: "Invalid pagination parameters.",
      });
    }

    if (!["all", "unread", "read"].includes(filter)) {
      return res.status(400).json({
        message: "Invalid notification filter.",
      });
    }

    if (
      type !== undefined &&
      !NOTIFICATION_TYPES.includes(type)
    ) {
      return res.status(400).json({
        message: "Invalid notification type.",
      });
    }

    const query = activeNotifications(req.user._id);

    // Filter by read status
    if (filter === "unread") {
      query.isRead = false;
    }

    if (filter === "read") {
      query.isRead = true;
    }

    // Filter by notification category
    if (type) {
      query.type = type;
    }

    const skip = (pageNumber - 1) * pageSize;

    const [notifications, total, unreadCount] =
      await Promise.all([
        Notification.find(query)
          .sort({ createdAt: -1, _id: -1 })
          .skip(skip)
          .limit(pageSize)
          .lean(),

        Notification.countDocuments(query),

        Notification.countDocuments({
          ...activeNotifications(req.user._id),
          isRead: false,
        }),
      ]);

    return res.status(200).json({
      notifications,
      unreadCount,

      pagination: {
        page: pageNumber,
        limit: pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        hasNextPage: skip + pageSize < total,
        hasPreviousPage: pageNumber > 1,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/notifications/unread-count
// Retrieve the number of unread notifications
export const getUnreadCount = async (req, res) => {
  try {
    const unreadCount =
      await Notification.countDocuments({
        ...activeNotifications(req.user._id),
        isRead: false,
      });

    return res.status(200).json({
      unreadCount,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/notifications/:id
// Retrieve a single notification
export const getNotificationById = async (
  req,
  res
) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        message: "Invalid notification ID.",
      });
    }

    const notification = await Notification.findOne({
      ...activeNotifications(req.user._id),
      _id: id,
    }).lean();

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found.",
      });
    }

    return res.status(200).json({
      notification,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PATCH /api/notifications/:id/read
// Mark one notification as read
export const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        message: "Invalid notification ID.",
      });
    }

    const query = {
      ...activeNotifications(req.user._id),
      _id: id,
    };

    // Only update unread notifications
    let notification =
      await Notification.findOneAndUpdate(
        {
          ...query,
          isRead: false,
        },
        {
          $set: {
            isRead: true,
            readAt: new Date(),
          },
        },
        {
          new: true,
          runValidators: true,
        }
      );

    // Preserve original readAt if already read
    if (!notification) {
      notification =
        await Notification.findOne(query);
    }

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found.",
      });
    }

    return res.status(200).json({
      message: "Notification marked as read.",
      notification,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PATCH /api/notifications/:id/unread
// Mark one notification as unread
export const markAsUnread = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        message: "Invalid notification ID.",
      });
    }

    const notification =
      await Notification.findOneAndUpdate(
        {
          ...activeNotifications(req.user._id),
          _id: id,
        },
        {
          $set: {
            isRead: false,
            readAt: null,
          },
        },
        {
          new: true,
          runValidators: true,
        }
      );

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found.",
      });
    }

    return res.status(200).json({
      message: "Notification marked as unread.",
      notification,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PATCH /api/notifications/read-all
// Mark all unread notifications as read
export const markAllAsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      {
        ...activeNotifications(req.user._id),
        isRead: false,
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      }
    );

    return res.status(200).json({
      message:
        "All matching notifications marked as read.",
      updatedCount: result.modifiedCount,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// DELETE /api/notifications/:id
// Delete a single notification
export const deleteNotification = async (
  req,
  res
) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        message: "Invalid notification ID.",
      });
    }

    const notification =
      await Notification.findOneAndDelete({
        _id: id,
        user: req.user._id,
      });

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found.",
      });
    }

    return res.status(200).json({
      message:
        "Notification deleted successfully.",
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// DELETE /api/notifications/clear-read
// Delete all read notifications
export const clearReadNotifications = async (
  req,
  res
) => {
  try {
    const result = await Notification.deleteMany({
      user: req.user._id,
      isRead: true,
    });

    return res.status(200).json({
      message:
        "Read notifications cleared successfully.",
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// DELETE /api/notifications/clear-all
// Delete all notifications belonging to the user
export const clearAllNotifications = async (
  req,
  res
) => {
  try {
    const result = await Notification.deleteMany({
      user: req.user._id,
    });

    return res.status(200).json({
      message:
        "All notifications cleared successfully.",
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
