
import mongoose from "mongoose";

const reminderDeliverySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    habit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Habit",
      required: true,
    },

    reminder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Reminder",
      required: true,
    },

    channel: {
      type: String,
      enum: ["email"],
      default: "email",
      required: true,
    },

    scheduledDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },

    scheduledAt: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "processing",
        "sent",
        "failed",
        "cancelled",
      ],
      default: "pending",
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },

    nextAttemptAt: {
      type: Date,
      default: Date.now,
    },

    lockedUntil: {
      type: Date,
      default: null,
    },

    lockToken: {
      type: String,
      default: null,
    },

    sentAt: {
      type: Date,
      default: null,
    },

    lastError: {
      type: String,
      maxlength: 500,
      default: "",
    },

    expiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

reminderDeliverySchema.index(
  {
    reminder: 1,
    channel: 1,
    scheduledDate: 1,
  },
  {
    unique: true,
  }
);

reminderDeliverySchema.index({
  status: 1,
  nextAttemptAt: 1,
});

reminderDeliverySchema.index({
  status: 1,
  lockedUntil: 1,
});

reminderDeliverySchema.index(
  {
    expiresAt: 1,
  },
  {
    expireAfterSeconds: 0,
  }
);

const ReminderDelivery = mongoose.model(
  "ReminderDelivery",
  reminderDeliverySchema
);

export default ReminderDelivery;
