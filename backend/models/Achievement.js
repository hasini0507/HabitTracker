import mongoose from "mongoose";

const achievementSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    key: {
      type: String,
      required: true,
    },

    name: {
      type: String,
      required: true,
    },

    description: {
      type: String,
      default: "",
    },

    icon: {
      type: String,
      default: "🏆",
    },

    color: {
      type: String,
      default: "#f59e0b",
    },

    category: {
      type: String,
      default: "habits",
    },

    xp: {
      type: Number,
      default: 50,
      min: 0,
    },

    unlockedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

achievementSchema.index(
  { user: 1, key: 1 },
  { unique: true }
);

export default mongoose.model(
  "Achievement",
  achievementSchema
);