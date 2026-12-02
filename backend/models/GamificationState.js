import mongoose from "mongoose";

const gamificationStateSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    highestLevel: {
      type: Number,
      default: 1,
      min: 1,
    },

    highestXP: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastEvaluatedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model(
  "GamificationState",
  gamificationStateSchema
);