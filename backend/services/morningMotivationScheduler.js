import cron from "node-cron";
import { DateTime } from "luxon";

import User from "../models/User.js";
import Habit from "../models/Habit.js";
import HabitLog from "../models/HabitLog.js";
import Notification from "../models/Notification.js";

import { generateText } from "../utils/aiService.js";

let schedulerTask = null;
let isRunning = false;

const MOTIVATION_HOUR = 7;

async function generateMotivation(user, now) {
  const habits = await Habit.find({
    user: user._id,
    isArchived: false,
  })
    .select("_id")
    .lean();

  const completions = await HabitLog.countDocuments({
    user: user._id,
    habit: {
      $in: habits.map((habit) => habit._id),
    },
    completed: true,
    completedDate: {
      $gte: now.minus({ days: 7 }).toISODate(),
      $lt: now.toISODate(),
    },
  });

  const fallback =
    "Good morning! Every small step matters. " +
    "Focus on one habit at a time and make today count.";

  const prompt = `
    You are a supportive habit coach.

    Write a short morning motivational message.

    Facts:
    Active habits: ${habits.length}
    Habit completions over the previous 7 days: ${completions}

    Requirements:
    - Maximum 60 words.
    - Encouraging and practical.
    - Do not invent statistics.
    - Do not shame the user.
    - Plain text only.
    - No headings or Markdown.
  `;

  try {
    const content = await generateText(prompt);

    if (
      typeof content === "string" &&
      content.trim() &&
      !content.toLowerCase().includes("couldn't generate an insight")
    ) {
      return {
        message: content.trim().slice(0, 1000),
        source: "ai",
      };
    }
  } catch (error) {
    console.warn(
      "[Morning Motivation] AI unavailable:",
      error.message
    );
  }

  return {
    message: fallback,
    source: "fallback",
  };
}

export async function processMorningMotivation() {
  if (isRunning) return;

  isRunning = true;

  let created = 0;

  try {
    const users = User.find({
      morningMotivation: true,
    })
      .select("_id timezone")
      .lean()
      .cursor();

    for await (const user of users) {
      try {
        const now = DateTime.now().setZone(
          user.timezone || "UTC"
        );

        if (!now.isValid) continue;

        // Send between 7 AM and 10 AM local time
        if (
          now.hour < MOTIVATION_HOUR ||
          now.hour >= 10
        ) {
          continue;
        }

        const today = now.toISODate();

        const dedupeKey =
          `morning_motivation:${today}`;

        // Avoid unnecessary Gemini requests
        const existing = await Notification.exists({
          user: user._id,
          dedupeKey,
        });

        if (existing) continue;

        const { message, source } =
          await generateMotivation(user, now);

        // Recheck preference before saving
        const eligible = await User.exists({
          _id: user._id,
          morningMotivation: true,
        });

        if (!eligible) continue;

        const result = await Notification.updateOne(
          {
            user: user._id,
            dedupeKey,
          },
          {
            $setOnInsert: {
              user: user._id,
              type: "morning_motivation",
              title: "Good Morning! ☀️",
              message,
              priority: "normal",
              isRead: false,
              readAt: null,
              actionUrl: "/dashboard",
              dedupeKey,

              metadata: {
                source,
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

      } catch (error) {
        console.error(
          `[Morning Motivation] User ${user._id}:`,
          error.message
        );
      }
    }

    if (created > 0) {
      console.log(
        `[Morning Motivation] Created ${created} notifications.`
      );
    }

  } catch (error) {
    console.error(
      "[Morning Motivation] Scheduler error:",
      error.message
    );
  } finally {
    isRunning = false;
  }
}

export function startMorningMotivationScheduler() {
  if (schedulerTask) return schedulerTask;

  schedulerTask = cron.schedule(
    "*/15 * * * *",
    async () => {
      await processMorningMotivation();
    },
    {
      timezone: "UTC",
    }
  );

  console.log(
    "[Morning Motivation] Started — checking every 15 minutes."
  );

  void processMorningMotivation();

  return schedulerTask;
}

export function stopMorningMotivationScheduler() {
  if (schedulerTask) {
    schedulerTask.stop();
    schedulerTask = null;

    console.log(
      "[Morning Motivation] Stopped."
    );
  }
}