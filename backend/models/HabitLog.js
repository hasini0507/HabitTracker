import mongoose from "mongoose";

const habitLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    habit: { type: mongoose.Schema.Types.ObjectId, ref: "Habit", required: true, index: true },
    // A YYYY-MM-DD calendar key avoids UTC conversion and off-by-one-day errors.
    completedDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    completed: { type: Boolean, default: true },
  },
  { timestamps: true }
);

habitLogSchema.index({ user: 1, habit: 1, completedDate: 1 }, { unique: true });
habitLogSchema.index({ user: 1, completedDate: 1 });
export default mongoose.model("HabitLog", habitLogSchema);
