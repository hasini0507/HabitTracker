import mongoose from "mongoose";

const habitSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    category: { type: String, trim: true, maxlength: 50, default: "Other" },
    frequency: { type: String, enum: ["daily", "weekly"], default: "daily" },
    targetDays: { type: Number, min: 1, max: 7, default: 7 },
    icon: { type: String, maxlength: 16, default: "🎯" },
    color: { type: String, default: "#6366f1", match: /^#[0-9a-fA-F]{6}$/ },
    isArchived: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

habitSchema.index({ user: 1, isArchived: 1, order: 1 });
export default mongoose.model("Habit", habitSchema);
