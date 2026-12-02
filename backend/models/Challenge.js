import mongoose from "mongoose";

const challengeSchema = new mongoose.Schema(
  {
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    category: {
      type: String,
      trim: true,
      maxlength: 50,
      default: "General",
    },

    icon: {
      type: String,
      maxlength: 16,
      default: "🏆",
    },

    color: {
      type: String,
      default: "#f97316",
      match: /^#[0-9a-fA-F]{6}$/,
    },

    finalizedAt: {
  type: Date,
  default: null,
},

finalResults: {
  type: mongoose.Schema.Types.Mixed,
  default: null,
},

    startDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },

    endDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },

    timezone: {
      type: String,
      default: "UTC",
    },

    targetCompletions: {
      type: Number,
      required: true,
      min: 1,
      max: 365,
      validate: {
        validator: Number.isInteger,
        message: "Target completions must be an integer.",
      },
    },

    visibility: {
      type: String,
      enum: ["public", "friends", "private"],
      default: "friends",
    },

    status: {
      type: String,
      enum: [
        "upcoming",
        "active",
        "completed",
        "cancelled",
      ],
      default: "upcoming",
    },

    maxParticipants: {
      type: Number,
      min: 2,
      max: 100,
      default: 20,
      validate: {
        validator: Number.isInteger,
        message: "Participant limit must be an integer.",
      },
    },
  },

  {
    timestamps: true,
  }
);

// ==========================================
// DATE VALIDATION
// ==========================================

challengeSchema.pre("validate", function () {
  if (
    this.startDate &&
    this.endDate &&
    this.endDate < this.startDate
  ) {
    this.invalidate(
      "endDate",
      "End date cannot be before start date."
    );
  }
});

// ==========================================
// DATABASE INDEXES
// ==========================================

challengeSchema.index({
  visibility: 1,
  status: 1,
  startDate: 1,
});

challengeSchema.index({
  creator: 1,
  createdAt: -1,
});

challengeSchema.index({
  status: 1,
  finalizedAt: 1,
  endDate: 1,
});

// ==========================================
// EXPORT MODEL
// ==========================================

export default mongoose.model(
  "Challenge",
  challengeSchema
);