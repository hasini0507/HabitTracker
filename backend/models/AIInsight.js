import mongoose from "mongoose";

const aiInsightSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, required: true, enum: ["weekly-report", "suggestions", "recovery", "motivation"] },
    content: { type: mongoose.Schema.Types.Mixed, required: true },
    periodKey: { type: String, default: "" },
  },
  { timestamps: true }
);
aiInsightSchema.index({ user: 1, type: 1, periodKey: 1 });
export default mongoose.model("AIInsight", aiInsightSchema);
