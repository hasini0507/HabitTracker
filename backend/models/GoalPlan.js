import mongoose from "mongoose";

const goalHabitSchema = new mongoose.Schema(
  {
    habit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Habit",
      required: true,
    },

    name: {
      type: String,
      required: true,
      maxlength: 120,
    },

    frequency: {
      type: String,
      enum: ["daily", "weekly"],
      default: "daily",
    },

    targetDays: {
      type: Number,
      min: 1,
      max: 7,
      default: 7,
    },

    linkedDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
  },
  {
    _id: false,
  }
);

const goalPlanSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    coachHistory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CoachHistory",
      required: true,
    },

    goal: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    duration: {
      type: Number,
      enum: [7, 14, 30],
      required: true,
    },

    experienceLevel: {
      type: String,
      enum: [
        "beginner",
        "intermediate",
        "advanced",
      ],
      default: "beginner",
    },

    availableMinutes: {
      type: Number,
      enum: [15, 30, 45, 60, 90],
      default: 30,
    },

    difficulty: {
      type: String,
      enum: [
        "easy",
        "moderate",
        "challenging",
      ],
      default: "moderate",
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

    habits: {
      type: [goalHabitSchema],
      default: [],
    },

    status: {
      type: String,
      enum: [
        "active",
        "completed",
        "abandoned",
      ],
      default: "active",
    },

    completedAt: {
      type: Date,
      default: null,
    },

    abandonedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

goalPlanSchema.index({
  user: 1,
  status: 1,
  createdAt: -1,
});

goalPlanSchema.index(
  {
    user: 1,
    coachHistory: 1,
  },
  {
    unique: true,
  }
);

export default mongoose.model(
  "GoalPlan",
  goalPlanSchema
);