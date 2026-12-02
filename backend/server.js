import "dotenv/config";
import express from "express";
import cors from "cors";

import { connectDatabase } from "./config/db.js";

// API routes
import authRoutes from "./routes/auth.js";
import habitRoutes from "./routes/habit.js";
import logRoutes from "./routes/log.js";
import aiRoutes from "./routes/ai.js";
import friendRoutes from "./routes/friends.js";
import reminderRoutes from "./routes/reminders.js";
import notificationRoutes from "./routes/notifications.js";
import analyticsRoutes from "./routes/analytics.js";
import goalRoutes from "./routes/goals.js";
import challengeRoutes from "./routes/challenges.js";
import gamificationRoutes from "./routes/gamification.js";
import Achievement from "./models/Achievement.js";
import GamificationState from "./models/GamificationState.js";
import {
  securityHeaders,
  apiLimiter,
  authLimiter,
  validateRequest,
} from "./middleware/security.js";

import {
  startGamificationScheduler,
  stopGamificationScheduler,
} from "./services/gamificationScheduler.js";

// Error handling
import {
  errorHandler,
  notFound,
} from "./middleware/errorHandler.js";

// Background schedulers
import {
  startReminderScheduler,
  stopReminderScheduler,
} from "./services/reminderScheduler.js";

import {
  startMissedHabitScheduler,
  stopMissedHabitScheduler,
} from "./services/missedHabitScheduler.js";

import {
  startMorningMotivationScheduler,
  stopMorningMotivationScheduler,
} from "./services/morningMotivationScheduler.js";

import {
  startEmailDeliveryWorker,
  stopEmailDeliveryWorker,
} from "./services/emailDeliveryWorker.js";

import {
  startChallengeScheduler,
  stopChallengeScheduler,
} from "./services/challengeScheduler.js";

// Models
import Reminder from "./models/Reminder.js";
import Notification from "./models/Notification.js";
import ReminderDelivery from "./models/ReminderDelivery.js";
import Challenge from "./models/Challenge.js";
import ChallengeParticipant from "./models/ChallengeParticipant.js";

const app = express();
app.disable("x-powered-by");

app.use(securityHeaders);

// ==========================================
// CONFIGURATION
// ==========================================

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is not configured.");
  process.exit(1);
}

app.use(
  cors({
    origin: (
      process.env.CLIENT_URL ||
      "http://localhost:5173"
    )
      .split(",")
      .map((url) => url.trim()),
    credentials: true,
  })
);

app.use(express.json({ limit: "100kb" }));
app.use(validateRequest);

app.use("/api", apiLimiter);

app.use("/api/auth/login", authLimiter);

app.use("/api/auth/register", authLimiter);

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
  });
});

// ==========================================
// API ROUTES
// ==========================================

app.use("/api/auth", authRoutes);
app.use("/api/habits", habitRoutes);
app.use("/api/logs", logRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/friends", friendRoutes);
app.use("/api/challenges", challengeRoutes);
app.use("/api/reminders", reminderRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/goals", goalRoutes);
app.use("/api/gamification", gamificationRoutes);

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

const port = Number(process.env.PORT) || 8000;

// ==========================================
// START APPLICATION
// ==========================================

async function startServer() {
  try {
    await connectDatabase();

    // Initialize collections and indexes
    await Promise.all([
      Reminder.init(),
      Notification.init(),
      ReminderDelivery.init(),
      Challenge.init(),
      ChallengeParticipant.init(),
      Achievement.init(),
      GamificationState.init(),
    ]);

    const server = app.listen(port, () => {
      console.log(
        `API listening on http://localhost:${port}`
      );

      // ==========================================
      // REMINDER SCHEDULER
      // ==========================================

      if (
        process.env.REMINDER_SCHEDULER_ENABLED !== "false"
      ) {
        startReminderScheduler();
      } else {
        console.log(
          "[Reminder Scheduler] Disabled by configuration."
        );
      }

      // ==========================================
      // MISSED HABIT SCHEDULER
      // ==========================================

      if (
        process.env.MISSED_HABIT_REMINDER_ENABLED === "true"
      ) {
        startMissedHabitScheduler();
      } else {
        console.log(
          "[Missed Habit Scheduler] Disabled by configuration."
        );
      }

      // ==========================================
      // MORNING MOTIVATION SCHEDULER
      // ==========================================

      if (
        process.env.MORNING_MOTIVATION_ENABLED === "true"
      ) {
        startMorningMotivationScheduler();
      } else {
        console.log(
          "[Morning Motivation] Disabled by configuration."
        );
      }

      // ==========================================
      // CHALLENGE SCHEDULER
      // ==========================================

      if (
        process.env.CHALLENGE_SCHEDULER_ENABLED !== "false"
      ) {
        startChallengeScheduler();
      } else {
        console.log(
          "[Challenge Scheduler] Disabled by configuration."
        );
      }

      startGamificationScheduler();
      // ==========================================
      // EMAIL DELIVERY WORKER
      // ==========================================

      if (
        process.env.EMAIL_REMINDER_ENABLED === "true"
      ) {
        if (
          process.env.EMAIL_USER &&
          process.env.EMAIL_PASS
        ) {
          startEmailDeliveryWorker();
        } else {
          console.warn(
            "[Email Worker] Email credentials are missing."
          );
        }
      } else {
        console.log(
          "[Email Worker] Disabled by configuration."
        );
      }
    });

    // ==========================================
    // GRACEFUL SHUTDOWN
    // ==========================================

    let shuttingDown = false;

    const shutdown = (signal) => {
      if (shuttingDown) {
        return;
      }

      shuttingDown = true;

      console.log(
        `${signal} received. Shutting down server...`
      );

      // Stop all background schedulers
      stopChallengeScheduler();
      stopReminderScheduler();
      stopMissedHabitScheduler();
      stopMorningMotivationScheduler();
      stopEmailDeliveryWorker();
      stopGamificationScheduler();

      const timeout = setTimeout(() => {
        process.exit(1);
      }, 10000);

      timeout.unref();

      server.close(() => {
        clearTimeout(timeout);
        process.exit(0);
      });
    };

    process.on("SIGINT", () => {
      shutdown("SIGINT");
    });

    process.on("SIGTERM", () => {
      shutdown("SIGTERM");
    });

  } catch (error) {
    console.error(
      `Server startup failed: ${error.message}`
    );

    process.exit(1);
  }
}

startServer();