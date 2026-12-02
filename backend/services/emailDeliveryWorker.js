
import cron from "node-cron";
import { randomUUID } from "node:crypto";

import ReminderDelivery from "../models/ReminderDelivery.js";
import Reminder from "../models/Reminder.js";
import Habit from "../models/Habit.js";
import HabitLog from "../models/HabitLog.js";
import User from "../models/User.js";

import {
  sendHabitReminderEmail,
} from "./reminderEmailService.js";

const MAX_ATTEMPTS = 3;
const BATCH_SIZE = 20;

const LOCK_DURATION_MS = 10 * 60 * 1000;
const MAX_DELIVERY_AGE_MS = 60 * 60 * 1000;
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

let workerTask = null;
let isRunning = false;

function getExpirationDate() {
  return new Date(Date.now() + RETENTION_MS);
}

// Atomically claim one pending delivery
async function claimDelivery() {
  const now = new Date();
  const lockToken = randomUUID();

  return ReminderDelivery.findOneAndUpdate(
    {
      attempts: {
        $lt: MAX_ATTEMPTS,
      },

      $or: [
        {
          status: "pending",
          nextAttemptAt: {
            $lte: now,
          },
        },
        {
          status: "processing",
          lockedUntil: {
            $lte: now,
          },
        },
      ],
    },
    {
      $set: {
        status: "processing",
        lockToken,
        lockedUntil: new Date(
          Date.now() + LOCK_DURATION_MS
        ),
      },

      $inc: {
        attempts: 1,
      },
    },
    {
      new: true,
      sort: {
        nextAttemptAt: 1,
      },
    }
  );
}

// Update only a delivery owned by this worker
async function updateDelivery(delivery, changes) {
  return ReminderDelivery.updateOne(
    {
      _id: delivery._id,
      status: "processing",
      lockToken: delivery.lockToken,
    },
    {
      $set: {
        ...changes,
        lockToken: null,
        lockedUntil: null,
      },
    }
  );
}

// Cancel an invalid or outdated delivery
async function cancelDelivery(delivery, reason) {
  await updateDelivery(delivery, {
    status: "cancelled",
    lastError: reason,
    expiresAt: getExpirationDate(),
  });
}

// Process one claimed email delivery
async function processDelivery(delivery) {
  try {
    const age =
      Date.now() -
      new Date(delivery.scheduledAt).getTime();

    if (age > MAX_DELIVERY_AGE_MS) {
      await cancelDelivery(
        delivery,
        "Reminder delivery expired."
      );

      return "cancelled";
    }

    const [user, habit, reminder] =
      await Promise.all([
        User.findById(delivery.user)
          .select("name email timezone"),

        Habit.findOne({
          _id: delivery.habit,
          user: delivery.user,
          isArchived: false,
        }),

        Reminder.findOne({
          _id: delivery.reminder,
          user: delivery.user,
          habit: delivery.habit,
          enabled: true,
          "channels.email": true,
        }),
      ]);

    if (!user || !habit || !reminder) {
      await cancelDelivery(
        delivery,
        "User, habit or reminder is unavailable."
      );

      return "cancelled";
    }

    // Check completion again before sending
    const completed = await HabitLog.exists({
      user: user._id,
      habit: habit._id,
      completedDate: delivery.scheduledDate,
      completed: true,
    });

    if (completed) {
      await cancelDelivery(
        delivery,
        "Habit already completed."
      );

      return "cancelled";
    }

    await sendHabitReminderEmail({
      user,
      habit,
      reminder,
      scheduledAt: delivery.scheduledAt,
    });

    await updateDelivery(delivery, {
      status: "sent",
      sentAt: new Date(),
      lastError: "",
      expiresAt: getExpirationDate(),
    });

    console.log(
      `[Email Worker] Sent delivery ${delivery._id}`
    );

    return "sent";
  } catch (error) {
    const errorMessage = String(
      error.message || "Email delivery failed."
    ).slice(0, 500);

    const exhausted =
      delivery.attempts >= MAX_ATTEMPTS;

    if (exhausted) {
      await updateDelivery(delivery, {
        status: "failed",
        lastError: errorMessage,
        expiresAt: getExpirationDate(),
      });

      console.error(
        `[Email Worker] Delivery failed: ${delivery._id}`
      );

      return "failed";
    }

    // Retry after 2 minutes, then 4 minutes
    const retryDelay =
      Math.pow(2, delivery.attempts) *
      60 *
      1000;

    await updateDelivery(delivery, {
      status: "pending",
      lastError: errorMessage,
      nextAttemptAt: new Date(
        Date.now() + retryDelay
      ),
    });

    console.log(
      `[Email Worker] Retry scheduled: ${delivery._id}`
    );

    return "retry";
  }
}

// Process pending email jobs
export async function processEmailDeliveries() {
  if (isRunning) {
    return;
  }

  isRunning = true;

  try {
    // Recover exhausted jobs after a worker crash
    await ReminderDelivery.updateMany(
      {
        status: "processing",
        attempts: {
          $gte: MAX_ATTEMPTS,
        },
        lockedUntil: {
          $lte: new Date(),
        },
      },
      {
        $set: {
          status: "failed",
          lastError: "Delivery attempts exhausted.",
          lockToken: null,
          lockedUntil: null,
          expiresAt: getExpirationDate(),
        },
      }
    );

    for (let i = 0; i < BATCH_SIZE; i++) {
      const delivery = await claimDelivery();

      if (!delivery) {
        break;
      }

      await processDelivery(delivery);
    }
  } catch (error) {
    console.error(
      "[Email Worker] Error:",
      error.message
    );
  } finally {
    isRunning = false;
  }
}

// Start email delivery worker
export function startEmailDeliveryWorker() {
  if (workerTask) {
    return workerTask;
  }

  workerTask = cron.schedule(
    "* * * * *",
    async () => {
      await processEmailDeliveries();
    },
    {
      timezone: "UTC",
    }
  );

  console.log(
    "[Email Worker] Started — checking every minute."
  );

  void processEmailDeliveries();

  return workerTask;
}

// Stop email delivery worker
export function stopEmailDeliveryWorker() {
  if (workerTask) {
    workerTask.stop();
    workerTask = null;

    console.log("[Email Worker] Stopped.");
  }
}
