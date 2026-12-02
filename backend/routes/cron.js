import express from "express";
import { timingSafeEqual } from "node:crypto";

import {
  processDueReminders,
} from "../services/reminderScheduler.js";

import {
  processMissedHabits,
} from "../services/missedHabitScheduler.js";

import {
  processMorningMotivation,
} from "../services/morningMotivationScheduler.js";

import {
  processEmailDeliveries,
} from "../services/emailDeliveryWorker.js";

import {
  runChallengeScheduler,
} from "../services/challengeScheduler.js";

import {
  runGamificationScheduler,
} from "../services/gamificationScheduler.js";

const router = express.Router();

// Protect background jobs with a separate secret
function authorizeCron(req, res, next) {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return res.status(503).json({
      message: "Cron secret is not configured.",
    });
  }

  const expected = Buffer.from(`Bearer ${secret}`);

  const received = Buffer.from(
    req.get("authorization") || ""
  );

  if (
    expected.length !== received.length ||
    !timingSafeEqual(expected, received)
  ) {
    return res.status(401).json({
      message: "Unauthorized.",
    });
  }

  next();
}

const jobs = {
  reminders: processDueReminders,
  "missed-habits": processMissedHabits,
  motivation: processMorningMotivation,
  emails: processEmailDeliveries,
  challenges: runChallengeScheduler,
  gamification: runGamificationScheduler,
};

router.post("/:job", authorizeCron, async (req, res) => {
  res.set("Cache-Control", "no-store");

  const job = req.params.job;

  if (!Object.hasOwn(jobs, job)) {
    return res.status(404).json({
      message: "Unknown background job.",
    });
  }

  const startedAt = Date.now();

  try {
    console.log(`[Cron] Starting ${job}`);

    await jobs[job]();

    console.log(`[Cron] Finished ${job}`);

    return res.json({
      status: "finished",
      job,
      durationMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error(`[Cron] ${job}:`, error.message);

    return res.status(500).json({
      status: "failed",
      job,
      message: "Background job failed.",
    });
  }
});

export default router;