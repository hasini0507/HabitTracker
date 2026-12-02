import GamificationState from "../models/GamificationState.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";

import {
  getGamificationProfile,
} from "./gamificationService.js";

export async function evaluateRewards(userId) {
  const user = await User.findById(userId);

  if (!user) return null;

  const profile = await getGamificationProfile(user);

  try {
    await GamificationState.updateOne(
      { user: userId },
      {
        $setOnInsert: {
          user: userId,
          highestLevel: 1,
          highestXP: 0,
        },
      },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }
  }

  const previous =
    await GamificationState.findOneAndUpdate(
      {
        user: userId,
        highestLevel: {
          $lt: profile.level,
        },
      },
      {
        $max: {
          highestLevel: profile.level,
          highestXP: profile.totalXP,
        },
        $set: {
          lastEvaluatedAt: new Date(),
        },
      },
      { new: false }
    );

  if (previous) {
    await Notification.updateOne(
      {
        user: userId,
        dedupeKey: `level_up:${profile.level}`,
      },
      {
        $setOnInsert: {
          user: userId,

          type: "achievement",

          title: `Level ${profile.level} reached! 🎉`,

          message:
            `Congratulations! You have earned ${profile.totalXP} XP and reached Level ${profile.level}.`,

          priority: "normal",

          actionUrl: "/achievements",

          dedupeKey: `level_up:${profile.level}`,

          metadata: {
            level: profile.level,
            totalXP: profile.totalXP,
            event: "level_up",
          },
        },
      },
      { upsert: true }
    );
  }

  await GamificationState.updateOne(
    { user: userId },
    {
      $max: {
        highestXP: profile.totalXP,
      },
      $set: {
        lastEvaluatedAt: new Date(),
      },
    }
  );

  return profile;
}