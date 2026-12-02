import cron from "node-cron";

import User from "../models/User.js";

import {
  evaluateRewards,
} from "./gamificationRewardService.js";

let task = null;
let running = false;
let stopping = false;

export async function runGamificationScheduler() {
  if (running || stopping) return;

  running = true;

  try {
    const cursor = User.find({})
      .select("_id")
      .lean()
      .cursor();

    try {
      for await (const user of cursor) {
        if (stopping) break;

        try {
          await evaluateRewards(user._id);
        } catch (error) {
          console.error(
            "[Gamification User]",
            user._id,
            error.message
          );
        }
      }
    } finally {
      await cursor.close();
    }
  } catch (error) {
    console.error(
      "[Gamification Scheduler]",
      error.message
    );
  } finally {
    running = false;
  }
}

export function startGamificationScheduler() {
  if (
    task ||
    process.env.GAMIFICATION_SCHEDULER_ENABLED === "false"
  ) {
    return;
  }

  stopping = false;

  task = cron.schedule(
    "*/5 * * * *",
    runGamificationScheduler
  );

  console.log("Gamification scheduler started.");

  void runGamificationScheduler();
}

export function stopGamificationScheduler() {
  stopping = true;

  if (task) {
    task.stop();
    task = null;
  }
}