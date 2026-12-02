import mongoose from "mongoose";

const friendRequestSchema = new mongoose.Schema({
  from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  to: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  // Canonical unordered pair makes reciprocal concurrent requests impossible.
  pairKey: { type: String, required: true, unique: true },
  status: { type: String, enum: ["pending", "accepted"], default: "pending", required: true },
}, { timestamps: true });

// There can be only one relationship record for an ordered pair. The controller
// checks both directions, so reciprocal requests cannot create another record.
friendRequestSchema.index({ from: 1, to: 1 }, { unique: true });
friendRequestSchema.pre("validate", function pair(next) {
  if (this.from && this.to) this.pairKey = [String(this.from), String(this.to)].sort().join(":");
  next();
});
export default mongoose.model("FriendRequest", friendRequestSchema);
