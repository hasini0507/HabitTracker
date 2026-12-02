
import mongoose from "mongoose";

const reminderSchema = new mongoose.Schema(
  {
    // Owner of the reminder
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Associated habit
    habit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Habit",
      required: true,
      index: true,
    },

    // Enable or disable reminder
    enabled: {
      type: Boolean,
      default: true,
    },

    // Reminder time in 24-hour format
    time: {
      type: String,
      required: true,
      match: [
        /^([01]\d|2[0-3]):[0-5]\d$/,
        "Reminder time must be in HH:mm format.",
      ],
    },

    // Reminder frequency
    frequency: {
      type: String,
      enum: ["daily", "weekly"],
      default: "daily",
    },

    // Sunday = 0, Monday = 1, Saturday = 6
    daysOfWeek: {
      type: [
        {
          type: Number,
          min: 0,
          max: 6,
        },
      ],
      default: [0, 1, 2, 3, 4, 5, 6],

      validate: {
        validator(days) {
          return (
            Array.isArray(days) &&
            days.length > 0 &&
            days.length <= 7 &&
            days.every(Number.isInteger) &&
            new Set(days).size === days.length
          );
        },

        message:
          "Select valid and unique reminder days.",
      },
    },

    // Notification delivery preferences
    channels: {
      inApp: {
        type: Boolean,
        default: true,
      },

      browser: {
        type: Boolean,
        default: false,
      },

      email: {
        type: Boolean,
        default: false,
      },
    },

    // Optional custom reminder message
    message: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },

    // Last successful reminder processing time
    lastSentAt: {
      type: Date,
      default: null,
    },

    // Next scheduled reminder time in UTC
    nextRunAt: {
      type: Date,
      default: null,
    },
  },

  {
    timestamps: true,
  }
);

// One reminder configuration per user and habit
reminderSchema.index(
  {
    user: 1,
    habit: 1,
  },
  {
    unique: true,
  }
);

// Efficient scheduler queries
reminderSchema.index({
  enabled: 1,
  nextRunAt: 1,
});

// Validate notification channels
reminderSchema.pre("validate", function () {
  if (
    this.enabled &&
    !this.channels?.inApp &&
    !this.channels?.browser &&
    !this.channels?.email
  ) {
    this.invalidate(
      "channels",
      "Select at least one notification channel."
    );
  }
});

const Reminder = mongoose.model(
  "Reminder",
  reminderSchema
);

export default Reminder;
