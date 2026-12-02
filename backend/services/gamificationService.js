import { DateTime } from "luxon";

import Habit from "../models/Habit.js";
import HabitLog from "../models/HabitLog.js";
import Achievement from "../models/Achievement.js";
import FriendRequest from "../models/FriendRequest.js";
import Challenge from "../models/Challenge.js";
import ChallengeParticipant from "../models/ChallengeParticipant.js";
import GoalPlan from "../models/GoalPlan.js";
import Notification from "../models/Notification.js";

import ACHIEVEMENTS from "../constants/achievements.js";

function calculateStreaks(dates, today) {
  const sorted = [...new Set(dates)].sort();

  let longestStreak = 0;
  let streak = 0;
  let previous = null;

  for (const date of sorted) {
    const expected = previous
      ? DateTime.fromISO(previous, { zone: "UTC" })
          .plus({ days: 1 })
          .toISODate()
      : null;

    streak = date === expected ? streak + 1 : 1;

    longestStreak = Math.max(
      longestStreak,
      streak
    );

    previous = date;
  }

  const yesterday = DateTime.fromISO(today, {
    zone: "UTC",
  })
    .minus({ days: 1 })
    .toISODate();

  return {
    longestStreak,

    currentStreak:
      previous === today || previous === yesterday
        ? streak
        : 0,
  };
}

export async function getGamificationMetrics(user) {
  const userId = user._id;
  const timezone = user.timezone || "UTC";

  const today = DateTime.now()
    .setZone(timezone)
    .toISODate();

  const [
    habits,
    logs,
    friends,
    memberships,
    challengesCreated,
    completedChallenges,
    goalsCompleted,
  ] = await Promise.all([
    Habit.find({ user: userId }).lean(),

    HabitLog.find({
      user: userId,
      completed: true,
      completedDate: { $lte: today },
    })
      .select("habit completedDate")
      .lean(),

    FriendRequest.countDocuments({
      status: "accepted",
      $or: [
        { from: userId },
        { to: userId },
      ],
    }),

    ChallengeParticipant.countDocuments({
      user: userId,
      joinedAt: { $ne: null },
    }),

    Challenge.countDocuments({
      creator: userId,
    }),

    Challenge.find({
      status: "completed",
      finalizedAt: { $ne: null },
      "finalResults.entries": {
        $elemMatch: {
          userId,
          achieved: true,
        },
      },
    })
      .select("_id")
      .lean(),

    GoalPlan.countDocuments({
      user: userId,
      status: "completed",
    }),
  ]);

  const byDate = new Map();

  for (const log of logs) {
    if (!byDate.has(log.completedDate)) {
      byDate.set(
        log.completedDate,
        new Set()
      );
    }

    byDate
      .get(log.completedDate)
      .add(String(log.habit));
  }

  const streaks = calculateStreaks(
    [...byDate.keys()],
    today
  );

  const dailyHabits = habits
    .filter(
      (habit) =>
        !habit.isArchived &&
        habit.frequency === "daily"
    )
    .map((habit) => ({
      id: String(habit._id),

      createdDate: DateTime.fromJSDate(
        new Date(habit.createdAt)
      )
        .setZone(timezone)
        .toISODate(),
    }));

  let perfectDays = 0;

  for (const [date, completed] of byDate) {
    const eligible = dailyHabits.filter(
      (habit) => habit.createdDate <= date
    );

    if (
      eligible.length > 0 &&
      eligible.every((habit) =>
        completed.has(habit.id)
      )
    ) {
      perfectDays += 1;
    }
  }

  return {
    completions: logs.length,
    activeDays: byDate.size,
    perfectDays,
    friends,

    challengesJoined: memberships,
    challengesCreated,

    challengesAchieved:
      completedChallenges.length,

    goalsCompleted,

    ...streaks,
  };
}

export async function unlockAchievements(
  userId,
  metrics
) {
  const unlocked = [];

  for (const definition of ACHIEVEMENTS) {
    const value =
      metrics[definition.metric] || 0;

    if (value < definition.requirement) {
      continue;
    }

    try {
      const result = await Achievement.updateOne(
        {
          user: userId,
          key: definition.key,
        },
        {
          $setOnInsert: {
            user: userId,
            key: definition.key,
            name: definition.name,
            description: definition.description,
            icon: definition.icon,
            color: definition.color,
            category: definition.category,
            xp: definition.xp,
            unlockedAt: new Date(),
          },
        },
        {
          upsert: true,
        }
      );

      if (!result.upsertedCount) continue;

      unlocked.push(definition);

      try {
        await Notification.updateOne(
          {
            user: userId,
            dedupeKey:
              `achievement:${definition.key}`,
          },
          {
            $setOnInsert: {
              user: userId,
              type: "achievement",

              title:
                `Achievement unlocked ${definition.icon}`,

              message:
                `You earned "${definition.name}" and ${definition.xp} XP!`,

              actionUrl: "/achievements",

              dedupeKey:
                `achievement:${definition.key}`,

              metadata: {
                achievementKey: definition.key,
                xp: definition.xp,
              },
            },
          },
          { upsert: true }
        );
      } catch (error) {
        console.error(
          "[Achievement Notification]",
          error.message
        );
      }
    } catch (error) {
      if (error.code !== 11000) {
        throw error;
      }
    }
  }

  return unlocked;
}

export async function getGamificationProfile(user) {
  const metrics =
    await getGamificationMetrics(user);

  const newlyUnlocked =
    await unlockAchievements(
      user._id,
      metrics
    );

  const earned = await Achievement.find({
    user: user._id,
  })
    .sort({ unlockedAt: -1 })
    .lean();

  const earnedMap = new Map(
    earned.map((item) => [
      item.key,
      item,
    ])
  );

  const xpBreakdown = {
    habits: metrics.completions * 10,

    perfectDays: metrics.perfectDays * 25,

    challenges:
      metrics.challengesAchieved * 100,

    achievements: earned.reduce(
      (total, item) =>
        total + (item.xp || 0),
      0
    ),
  };

  const totalXP = Object.values(
    xpBreakdown
  ).reduce(
    (total, value) => total + value,
    0
  );

  const level = Math.floor(totalXP / 100) + 1;
  const levelXP = totalXP % 100;

  const achievements = ACHIEVEMENTS.map(
    (definition) => {
      const record = earnedMap.get(
        definition.key
      );

      const current =
        metrics[definition.metric] || 0;

      return {
        ...definition,

        unlocked: Boolean(record),

        unlockedAt:
          record?.unlockedAt || null,

        current,

        progress: record
          ? 100
          : Math.min(
              100,
              Math.round(
                (current /
                  definition.requirement) *
                  100
              )
            ),
      };
    }
  );

  return {
    totalXP,
    level,
    levelXP,
    nextLevelXP: 100,
    xpToNextLevel: 100 - levelXP,
    levelProgress: levelXP,

    metrics,
    xpBreakdown,

    unlockedCount: earned.length,
    totalAchievements: ACHIEVEMENTS.length,

    achievements,
    newlyUnlocked,
  };
}