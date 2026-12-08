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
import cronRoutes from "./routes/cron.js";

// Models
import Reminder from "./models/Reminder.js";
import Notification from "./models/Notification.js";
import ReminderDelivery from "./models/ReminderDelivery.js";
import Challenge from "./models/Challenge.js";
import ChallengeParticipant from "./models/ChallengeParticipant.js";
import Achievement from "./models/Achievement.js";
import GamificationState from "./models/GamificationState.js";

// Security
import {
  securityHeaders,
  apiLimiter,
  authLimiter,
  validateRequest,
} from "./middleware/security.js";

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

import {
  startGamificationScheduler,
  stopGamificationScheduler,
} from "./services/gamificationScheduler.js";

const app = express();

const isVercel = process.env.VERCEL === "1";

const port = Number(process.env.PORT) || 8000;

app.disable("x-powered-by");

// ==========================================
// SECURITY AND CONFIGURATION
// ==========================================

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is not configured.");
}

app.use(securityHeaders);

const allowedOrigins = [
  ...(
    process.env.CLIENT_URL ||
    "http://localhost:5173"
  )
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean),

  // Capacitor Android application
  "https://localhost",
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(express.json({ limit: "100kb" }));

app.use(validateRequest);

// ==========================================
// DATABASE INITIALIZATION
// ==========================================

let databasePromise = null;

function initializeDatabase() {
  if (!databasePromise) {
    databasePromise = (async () => {
      await connectDatabase();

      await Promise.all([
        Reminder.init(),
        Notification.init(),
        ReminderDelivery.init(),
        Challenge.init(),
        ChallengeParticipant.init(),
        Achievement.init(),
        GamificationState.init(),
      ]);
    })().catch((error) => {
      databasePromise = null;
      throw error;
    });
  }

  return databasePromise;
}

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/health", async (req, res) => {
  try {
    await initializeDatabase();

    res.json({
      status: "ok",
      database: "connected",
      environment: isVercel ? "vercel" : "local",
    });
  } catch (error) {
    console.error(
      "[Health Check]",
      error.message
    );

    res.status(503).json({
      status: "unavailable",
      database: "connection failed",
    });
  }
});

// ==========================================
// API MIDDLEWARE
// ==========================================

app.use("/api", apiLimiter);

app.use("/api/auth/login", authLimiter);

app.use("/api/auth/register", authLimiter);

app.use("/api", async (req, res, next) => {
  try {
    await initializeDatabase();
    next();
  } catch (error) {
    console.error(
      "[Database Initialization]",
      error.message
    );

    res.status(503).json({
      message:
        "Database temporarily unavailable. Please try again.",
    });
  }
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
app.use("/api/cron", cronRoutes);

// Error handling
app.use(notFound);
app.use(errorHandler);

// ==========================================
// LOCAL BACKGROUND SCHEDULERS
// ==========================================

function startBackgroundWorkers() {
  if (
    process.env.REMINDER_SCHEDULER_ENABLED !== "false"
  ) {
    startReminderScheduler();
  }

  if (
    process.env.MISSED_HABIT_REMINDER_ENABLED === "true"
  ) {
    startMissedHabitScheduler();
  }

  if (
    process.env.MORNING_MOTIVATION_ENABLED === "true"
  ) {
    startMorningMotivationScheduler();
  }

  if (
    process.env.CHALLENGE_SCHEDULER_ENABLED !== "false"
  ) {
    startChallengeScheduler();
  }

  startGamificationScheduler();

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
  }
}

function stopBackgroundWorkers() {
  stopChallengeScheduler();
  stopReminderScheduler();
  stopMissedHabitScheduler();
  stopMorningMotivationScheduler();
  stopEmailDeliveryWorker();
  stopGamificationScheduler();
}

// ==========================================
// LOCAL SERVER STARTUP
// ==========================================

async function startServer() {
  try {
    await initializeDatabase();

    const server = app.listen(port, () => {
      console.log(
        `API listening on http://localhost:${port}`
      );

      startBackgroundWorkers();
    });

    let shuttingDown = false;

    const shutdown = (signal) => {
      if (shuttingDown) return;

      shuttingDown = true;

      console.log(
        `${signal} received. Shutting down server...`
      );

      stopBackgroundWorkers();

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

// Start a persistent server only locally
if (!isVercel) {
  startServer();
}

// Export Express application for Vercel
export default app;