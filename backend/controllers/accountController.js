import mongoose from "mongoose";

import User from "../models/User.js";
import Habit from "../models/Habit.js";
import HabitLog from "../models/HabitLog.js";
import AIInsight from "../models/AIInsight.js";
import FriendRequest from "../models/FriendRequest.js";
import Message from "../models/Message.js";
import Reminder from "../models/Reminder.js";
import Notification from "../models/Notification.js";
import ReminderDelivery from "../models/ReminderDelivery.js";
import CoachHistory from "../models/CoachHistory.js";
import GoalPlan from "../models/GoalPlan.js";
import GoalReview from "../models/GoalReview.js";
import Challenge from "../models/Challenge.js";
import ChallengeParticipant from "../models/ChallengeParticipant.js";
import Achievement from "../models/Achievement.js";
import GamificationState from "../models/GamificationState.js";

// Permanently delete the authenticated user's account
export const deleteAccount = async (req, res) => {
  let session;

  try {
    // 1. Verify authentication
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const { currentPassword, confirmation } =
      req.body || {};

    // 2. Validate current password
    if (
      typeof currentPassword !== "string" ||
      !currentPassword
    ) {
      return res.status(400).json({
        message: "Current password is required.",
      });
    }

    if (
      Buffer.byteLength(currentPassword, "utf8") > 72
    ) {
      return res.status(400).json({
        message: "Invalid password.",
      });
    }

    // 3. Require explicit confirmation
    if (confirmation !== "DELETE") {
      return res.status(400).json({
        message: "Type DELETE to confirm account deletion.",
      });
    }

    // 4. Retrieve authenticated user
    const user = await User.findById(userId)
      .select("+password");

    if (!user) {
      return res.status(404).json({
        message: "Account not found.",
      });
    }

    // 5. Verify current password
    const passwordMatches =
      await user.comparePassword(currentPassword);

    if (!passwordMatches) {
      return res.status(400).json({
        message: "Current password is incorrect.",
      });
    }

    // 6. Start MongoDB transaction
    session = await mongoose.startSession();

    await session.withTransaction(async () => {
      // Verify credentials have not changed
      const currentUser = await User.findOne({
        _id: userId,
        password: user.password,
      }).session(session);

      if (!currentUser) {
        const error = new Error(
          "Account credentials changed. Please try again."
        );

        error.statusCode = 409;
        throw error;
      }

      // 7. Find owned habits
      const habits = await Habit.find({
        user: userId,
      })
        .select("_id")
        .session(session)
        .lean();

      const habitIds = habits.map(
        (habit) => habit._id
      );

      // 8. Delete email reminder deliveries
      await ReminderDelivery.deleteMany(
        {
          $or: [
            { user: userId },
            { habit: { $in: habitIds } },
          ],
        },
        { session }
      );

      // 9. Delete notifications
      await Notification.deleteMany(
        {
          $or: [
            { user: userId },
            { habit: { $in: habitIds } },
          ],
        },
        { session }
      );

      // 10. Delete habit reminders
      await Reminder.deleteMany(
        {
          $or: [
            { user: userId },
            { habit: { $in: habitIds } },
          ],
        },
        { session }
      );

      // 11. Delete habit completion logs
      await HabitLog.deleteMany(
        {
          $or: [
            { user: userId },
            { habit: { $in: habitIds } },
          ],
        },
        { session }
      );

      // 12. Delete habits
      await Habit.deleteMany(
        { user: userId },
        { session }
      );

      // 13. Delete AI-generated insights
      await AIInsight.deleteMany(
        { user: userId },
        { session }
      );

      // 14. Delete friend relationships
      await FriendRequest.deleteMany(
        {
          $or: [
            { from: userId },
            { to: userId },
          ],
        },
        { session }
      );

      // 15. Delete sent and received messages
      await Message.deleteMany(
        {
          $or: [
            { sender: userId },
            { recipient: userId },
          ],
        },
        { session }
      );

      // ==========================================
      // 16. DELETE AI GOAL AND COACH DATA
      // ==========================================

      await GoalReview.deleteMany(
        { user: userId },
        { session }
      );

      await GoalPlan.deleteMany(
        { user: userId },
        { session }
      );

      await CoachHistory.deleteMany(
        { user: userId },
        { session }
      );

      // ==========================================
      // 17. DELETE SOCIAL CHALLENGE DATA
      // ==========================================

      // Find challenges created by this user
      const ownedChallenges = await Challenge.find({
        creator: userId,
      })
        .select("_id")
        .session(session)
        .lean();

      const ownedChallengeIds = ownedChallenges.map(
        (challenge) => challenge._id
      );

      // Delete challenge memberships
      await ChallengeParticipant.deleteMany(
        {
          $or: [
            { user: userId },
            {
              challenge: {
                $in: ownedChallengeIds,
              },
            },
          ],
        },
        { session }
      );

      // Remove invitations referencing this user
      await ChallengeParticipant.updateMany(
        { invitedBy: userId },
        {
          $unset: {
            invitedBy: "",
          },
        },
        { session }
      );

      // Delete challenges created by this user
      await Challenge.deleteMany(
        { creator: userId },
        { session }
      );

      // ==========================================
      // 18. ANONYMIZE FINAL CHALLENGE RESULTS
      // ==========================================

      // Preserve other participants' scores and
      // rankings without retaining deleted user details.

      await Challenge.updateMany(
        {
          "finalResults.entries.userId": userId,
        },
        {
          $set: {
            "finalResults.entries.$[entry].name":
              "Deleted user",

            "finalResults.entries.$[entry].username":
              "",

            "finalResults.entries.$[entry].avatar":
              "",
          },

          $unset: {
            "finalResults.entries.$[entry].userId": "",
          },
        },
        {
          session,

          arrayFilters: [
            {
              "entry.userId": userId,
            },
          ],
        }
      );

      // ==========================================
      // 19. DELETE ACHIEVEMENTS AND BADGES
      // ==========================================

      await Achievement.deleteMany(
        { user: userId },
        { session }
      );

      await GamificationState.deleteMany(
  { user: userId },
  { session }
);

      // ==========================================
      // 20. DELETE USER ACCOUNT
      // ==========================================

      const result = await User.deleteOne(
        {
          _id: userId,
          password: user.password,
        },
        { session }
      );

      if (result.deletedCount !== 1) {
        const error = new Error(
          "Unable to delete account. Please try again."
        );

        error.statusCode = 409;
        throw error;
      }
    });

    // 21. Return success after transaction commits
    return res.status(200).json({
      message:
        "Your account and associated data have been permanently deleted.",
    });

  } catch (error) {
    console.error(
      "Account deletion error:",
      error.message
    );

    if (error.statusCode === 409) {
      return res.status(409).json({
        message: error.message,
      });
    }

    // MongoDB standalone servers do not support
    // multi-document transactions.
    if (
      error.code === 20 ||
      error.message?.includes(
        "Transaction numbers are only allowed"
      )
    ) {
      return res.status(503).json({
        message:
          "Account deletion is temporarily unavailable due to database configuration.",
      });
    }

    return res.status(500).json({
      message:
        "Unable to delete account. Please try again later.",
    });

  } finally {
    if (session) {
      await session.endSession();
    }
  }
};