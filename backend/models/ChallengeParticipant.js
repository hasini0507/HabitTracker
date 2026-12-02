import mongoose from "mongoose";

const challengeParticipantSchema =
  new mongoose.Schema(
    {
      challenge: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Challenge",
        required: true,
        index: true,
      },

      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
      },

      habit: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Habit",
        default: null,
      },

      invitedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },

      role: {
        type: String,
        enum: ["creator", "participant"],
        default: "participant",
      },

      status: {
        type: String,
        enum: [
          "invited",
          "joined",
          "declined",
          "left",
        ],
        default: "invited",
      },

      joinedAt: {
        type: Date,
        default: null,
      },

      leftAt: {
        type: Date,
        default: null,
      },
    },

    {
      timestamps: true,
    }
  );

// ==========================================
// PREVENT DUPLICATE PARTICIPANTS
// ==========================================

challengeParticipantSchema.index(
  {
    challenge: 1,
    user: 1,
  },
  {
    unique: true,
  }
);

// ==========================================
// DATABASE INDEXES
// ==========================================

challengeParticipantSchema.index({
  challenge: 1,
  status: 1,
});

challengeParticipantSchema.index({
  user: 1,
  status: 1,
  createdAt: -1,
});

// ==========================================
// EXPORT MODEL
// ==========================================

export default mongoose.model(
  "ChallengeParticipant",
  challengeParticipantSchema
);