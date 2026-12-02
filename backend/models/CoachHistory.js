import mongoose from "mongoose";

const recommendedHabitSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    description: {
      type: String,
      default: "",
      maxlength: 500,
    },

    category: {
      type: String,
      default: "General",
      maxlength: 50,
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

    icon: {
      type: String,
      default: "🎯",
      maxlength: 16,
    },

    color: {
      type: String,
      default: "#f97316",
      match: /^#[0-9a-f]{6}$/i,
    },
  },
  {
    _id: false,
  }
);

const coachHistorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    type: {
      type: String,
      enum: ["coaching", "habit_plan", "chat"],
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    question: {
      type: String,
      default: "",
      maxlength: 2000,
    },

    content: {
      type: String,
      required: true,
      maxlength: 20000,
    },

    source: {
      type: String,
      enum: ["ai", "fallback"],
      default: "ai",
    },

    goal: {
      type: String,
      default: "",
      maxlength: 500,
    },

    duration: {
      type: Number,
      enum: [7, 14, 30, null],
      default: null,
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

    recommendedHabits: {
      type: [recommendedHabitSchema],
      default: [],
      validate: {
        validator: (habits) => habits.length <= 8,
        message: "Maximum eight recommended habits.",
      },
    },

    

    isSaved: {
      type: Boolean,
      default: false,
    },
  },

  
  {
    timestamps: true,
  }
);

coachHistorySchema.index({
  user: 1,
  createdAt: -1,
});

coachHistorySchema.index({
  user: 1,
  isSaved: 1,
  createdAt: -1,
});

export default mongoose.model(
  "CoachHistory",
  coachHistorySchema
);