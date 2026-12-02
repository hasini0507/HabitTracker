import cron from "node-cron";
import { DateTime } from "luxon";

import User from "../models/User.js";
import Habit from "../models/Habit.js";
import HabitLog from "../models/HabitLog.js";
import Notification from "../models/Notification.js";

let schedulerTask = null;
let isRunning = false;

const REMINDER_HOUR = 21;

export async function processMissedHabits() {
  if (isRunning) return;

  isRunning = true;

  let created = 0;

  try {
    const users = User.find({})
      .select("_id timezone")
      .lean()
      .cursor();

    for await (const user of users) {
      try {
        const now = DateTime.now().setZone(
          user.timezone || "UTC"
        );

        if (!now.isValid) continue;

        // Check incomplete habits after 9 PM
        if (now.hour < REMINDER_HOUR) continue;

        const today = now.toISODate();

        const habits = await Habit.find({
          user: user._id,
          isArchived: false,
          frequency: "daily",
          createdAt: {
            $lte: now.startOf("day").toJSDate(),
          },
        })
          .select("_id name icon")
          .lean();

        if (!habits.length) continue;

        const completedHabitIds =
          await HabitLog.distinct("habit", {
            user: user._id,
            habit: {
              $in: habits.map((habit) => habit._id),
            },
            completedDate: today,
            completed: true,
          });

        const completedSet = new Set(
          completedHabitIds.map(String)
        );

        const missedHabits = habits.filter(
          (habit) =>
            !completedSet.has(String(habit._id))
        );

        for (const habit of missedHabits) {
          const dedupeKey =
            `missed_habit:${habit._id}:${today}`;

          const result = await Notification.updateOne(
            {
              user: user._id,
              dedupeKey,
            },
            {
              $setOnInsert: {
                user: user._id,
                type: "missed_habit",
                title: "Habit Not Completed Yet",
                message:
                  `You haven't completed "${habit.name}" today. ` +
                  "There is still time to make progress!",
                habit: habit._id,
                priority: "normal",
                isRead: false,
                readAt: null,
                actionUrl: "/habits",
                dedupeKey,

                metadata: {
                  habitName: habit.name,
                  habitIcon: habit.icon,
                  scheduledDate: today,
                  timezone: user.timezone || "UTC",
                },
              },
            },
            {
              upsert: true,
              runValidators: true,
            }
          );

          created += result.upsertedCount || 0;
        }
      } catch (error) {
        console.error(
          `[Missed Habit Scheduler] User ${user._id}:`,
          error.message
        );
      }
    }

    if (created > 0) {
      console.log(
        `[Missed Habit Scheduler] Created ${created} notifications.`
      );
    }
  } catch (error) {
    console.error(
      "[Missed Habit Scheduler] Error:",
      error.message
    );
  } finally {
    isRunning = false;
  }
}

export function startMissedHabitScheduler() {
  if (schedulerTask) return schedulerTask;

  schedulerTask = cron.schedule(
    "*/15 * * * *",
    async () => {
      await processMissedHabits();
    },
    {
      timezone: "UTC",
    }
  );

  console.log(
    "[Missed Habit Scheduler] Started — checking every 15 minutes."
  );

  void processMissedHabits();

  return schedulerTask;
}

export function stopMissedHabitScheduler() {
  if (schedulerTask) {
    schedulerTask.stop();
    schedulerTask = null;

    console.log(
      "[Missed Habit Scheduler] Stopped."
    );
  }
}