
import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    // Notification recipient
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Notification category
    type: {
      type: String,
      enum: [
        "habit_reminder",
        "missed_habit",
        "morning_motivation",
        "achievement",
        "friend_request",
        "challenge",
        "system",
      ],
      required: true,
      default: "system",
    },

    // Notification heading
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    // Notification content
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    // Optional associated habit
    habit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Habit",
      default: null,
    },

    // Optional associated reminder
    reminder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Reminder",
      default: null,
    },

    // Notification priority
    priority: {
      type: String,
      enum: ["low", "normal", "high"],
      default: "normal",
    },

    // Read or unread status
    isRead: {
      type: Boolean,
      default: false,
    },

    // Time when notification was read
    readAt: {
      type: Date,
      default: null,
    },

    // Internal navigation destination
    actionUrl: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",

      validate: {
        validator(value) {
          return (
            value === "" ||
            /^\/(?![\/\\])[^\\\s]*$/.test(value)
          );
        },

        message:
          "Notification action must be an internal path.",
      },
    },

    // Prevent duplicate scheduled notifications
    dedupeKey: {
      type: String,
      trim: true,
      maxlength: 200,
    },

    // Additional notification information
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },

    // Optional automatic expiration
    expiresAt: {
      type: Date,
      default: null,
    },
  },

  {
    timestamps: true,
  }
);

// Retrieve recent notifications efficiently
notificationSchema.index({
  user: 1,
  createdAt: -1,
});

// Efficient unread notification queries
notificationSchema.index({
  user: 1,
  isRead: 1,
  createdAt: -1,
});

// Find notifications associated with a habit
notificationSchema.index({
  user: 1,
  habit: 1,
});

// Prevent duplicate notifications for the same event
notificationSchema.index(
  {
    user: 1,
    dedupeKey: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      dedupeKey: { $type: "string" },
    },
  }
);

// Automatically remove expired notifications
notificationSchema.index(
  {
    expiresAt: 1,
  },
  {
    expireAfterSeconds: 0,
  }
);

// Synchronize read status when saving a document
notificationSchema.pre("validate", function () {
  if (this.isRead && !this.readAt) {
    this.readAt = new Date();
  }

  if (!this.isRead) {
    this.readAt = null;
  }
});

const Notification = mongoose.model(
  "Notification",
  notificationSchema
);

export default Notification;
