import mongoose from "mongoose";

const goalReviewSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    goalPlan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GoalPlan",
      required: true,
    },

    content: {
      type: String,
      required: true,
      maxlength: 12000,
    },

    source: {
      type: String,
      enum: ["ai", "fallback"],
      default: "ai",
    },

    progress: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },

    signature: {
      type: String,
      required: true,
    },

    generatedAt: {
      type: Date,
      default: Date.now,
    },
  },

  {
    timestamps: true,
  }
);

goalReviewSchema.index({
  user: 1,
  goalPlan: 1,
  generatedAt: -1,
});

export default mongoose.model(
  "GoalReview",
  goalReviewSchema
);