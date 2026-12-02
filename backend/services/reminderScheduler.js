import cron from "node-cron";
import mongoose from "mongoose";
import { DateTime } from "luxon";

import Reminder from "../models/Reminder.js";
import Notification from "../models/Notification.js";
import ReminderDelivery from "../models/ReminderDelivery.js";
import Habit from "../models/Habit.js";
import HabitLog from "../models/HabitLog.js";
import User from "../models/User.js";

import {
  calculateNextRunAt,
} from "../utils/reminderSchedule.js";

// Scheduler configuration
const BATCH_SIZE = 100;
const MAX_DELAY_MS = 30 * 60 * 1000;

let schedulerTask = null;
let isRunning = false;

// Calculate next reminder execution
function getNextRun(reminder, timezone, now) {
  return calculateNextRunAt({
    time: reminder.time,
    frequency: reminder.frequency,
    daysOfWeek: reminder.daysOfWeek,
    timezone,
    from: now,
  });
}

// Create an in-app notification
async function createInAppNotification({
  user,
  habit,
  reminder,
  scheduledAt,
  scheduledDate,
  timezone,
  session,
}) {
  const dedupeKey =
    `habit_reminder:${reminder._id}:${scheduledDate}`;

  const message =
    reminder.message ||
    `It's time to complete your habit: ${habit.name}`;

  const result = await Notification.updateOne(
    {
      user: user._id,
      dedupeKey,
    },
    {
      $setOnInsert: {
        user: user._id,
        type: "habit_reminder",
        title: "Habit Reminder",
        message,
        habit: habit._id,
        reminder: reminder._id,
        priority: "normal",
        isRead: false,
        readAt: null,
        actionUrl: "/habits",
        dedupeKey,

        metadata: {
          habitName: habit.name,
          habitIcon: habit.icon,
          scheduledAt,
          scheduledDate,
          timezone,
          browser: reminder.channels?.browser === true,
        },
      },
    },
    {
      upsert: true,
      runValidators: true,
      session,
    }
  );

  return result.upsertedCount > 0;
}

// Create a persistent email delivery job
async function queueEmailDelivery({
  user,
  habit,
  reminder,
  scheduledAt,
  scheduledDate,
  session,
}) {
  const result = await ReminderDelivery.updateOne(
    {
      reminder: reminder._id,
      channel: "email",
      scheduledDate,
    },
    {
      $setOnInsert: {
        user: user._id,
        habit: habit._id,
        reminder: reminder._id,
        channel: "email",
        scheduledDate,
        scheduledAt,
        status: "pending",
        attempts: 0,
        nextAttemptAt: new Date(),
        lockedUntil: null,
        lockToken: null,
        sentAt: null,
        lastError: "",
        expiresAt: null,
      },
    },
    {
      upsert: true,
      runValidators: true,
      session,
    }
  );

  return result.upsertedCount > 0;
}

// Process an individual reminder
async function processReminder(reminderId) {
  const session = await mongoose.startSession();

  let outcome = "skipped";

  try {
    await session.withTransaction(async () => {
      outcome = "skipped";

      const now = new Date();

      const reminder = await Reminder.findOne({
        _id: reminderId,
        enabled: true,
        nextRunAt: {
          $ne: null,
          $lte: now,
        },
      }).session(session);

      if (!reminder) {
        return;
      }

      const scheduledAt = reminder.nextRunAt;

      // Verify user existence
      const user = await User.findById(
        reminder.user
      )
        .select("_id timezone")
        .session(session);

      if (!user) {
        await Reminder.deleteOne(
          {
            _id: reminder._id,
          },
          {
            session,
          }
        );

        outcome = "removed";
        return;
      }

      // Verify habit ownership
      const habit = await Habit.findOne({
        _id: reminder.habit,
        user: user._id,
      }).session(session);

      if (!habit) {
        await Reminder.deleteOne(
          {
            _id: reminder._id,
          },
          {
            session,
          }
        );

        outcome = "removed";
        return;
      }

      // Disable archived habit reminders
      if (habit.isArchived) {
        reminder.enabled = false;
        reminder.nextRunAt = null;

        await reminder.save({ session });

        outcome = "disabled";
        return;
      }

      // Determine user timezone
      const timezone = user.timezone || "UTC";

      const localScheduledTime =
        DateTime.fromJSDate(scheduledAt, {
          zone: timezone,
        });

      if (!localScheduledTime.isValid) {
        throw new Error(
          "Invalid user timezone."
        );
      }

      const scheduledDate =
        localScheduledTime.toISODate();

      const nextRunAt = getNextRun(
        reminder,
        timezone,
        now
      );

      // Skip reminders that are too old
      const delay =
        now.getTime() -
        scheduledAt.getTime();

      if (delay > MAX_DELAY_MS) {
        reminder.nextRunAt = nextRunAt;

        await reminder.save({ session });

        outcome = "expired";
        return;
      }

      // Check whether habit is already completed
      const completed = await HabitLog.exists({
        user: user._id,
        habit: habit._id,
        completedDate: scheduledDate,
        completed: true,
      }).session(session);

      if (completed) {
        reminder.nextRunAt = nextRunAt;

        await reminder.save({ session });

        outcome = "completed";
        return;
      }

      // Prevent repeated reminders on the same date
      const lastSentDate = reminder.lastSentAt
        ? DateTime.fromJSDate(
            reminder.lastSentAt,
            {
              zone: timezone,
            }
          ).toISODate()
        : null;

      if (lastSentDate === scheduledDate) {
        reminder.nextRunAt = nextRunAt;

        await reminder.save({ session });

        outcome = "duplicate";
        return;
      }

      let inAppCreated = false;
      let emailQueued = false;

      // Channel 1: In-app notifications
      if (reminder.channels?.inApp || reminder.channels?.browser) {
        inAppCreated =
          await createInAppNotification({
            user,
            habit,
            reminder,
            scheduledAt,
            scheduledDate,
            timezone,
            session,
          });
      }

      // Channel 2: Email reminders
      if (reminder.channels?.email) {
        emailQueued =
          await queueEmailDelivery({
            user,
            habit,
            reminder,
            scheduledAt,
            scheduledDate,
            session,
          });
      }

      // Browser alerts use the persisted notification record.

      const supportedChannel =
        reminder.channels?.inApp ||
        reminder.channels?.browser ||
        reminder.channels?.email;

      if (supportedChannel) {
        // Records successful scheduling,
        // not actual SMTP delivery.
        reminder.lastSentAt = now;

        if (inAppCreated && emailQueued) {
          outcome = "both";
        } else if (inAppCreated) {
          outcome = "in-app";
        } else if (emailQueued) {
          outcome = "email";
        } else {
          outcome = "duplicate";
        }
      } else {
        outcome = "unsupported-channel";
      }

      // Advance reminder schedule
      reminder.nextRunAt = nextRunAt;

      await reminder.save({ session });
    });

    return outcome;
  } finally {
    await session.endSession();
  }
}

// Process all due reminders
export async function processDueReminders() {
  // Prevent overlapping scheduler executions
  if (isRunning) {
    return;
  }

  isRunning = true;

  try {
    const now = new Date();

    // Retrieve all due reminders
    const reminders = await Reminder.find({
      enabled: true,
      nextRunAt: {
        $ne: null,
        $lte: now,
      },
    })
      .select("_id nextRunAt")
      .sort({
        nextRunAt: 1,
      })
      .limit(BATCH_SIZE)
      .lean();

    if (reminders.length === 0) {
      return;
    }

    // Processing statistics
    const stats = {
      inApp: 0,
      email: 0,
      skipped: 0,
      failed: 0,
    };

    // Human-readable outcome messages
    const outcomeMessages = {
      both:
        "In-app notification created and email queued.",

      "in-app":
        "In-app notification created.",

      email:
        "Email delivery queued.",

      completed:
        "Habit already completed for the scheduled date.",

      duplicate:
        "Reminder already processed or delivery record already exists.",

      expired:
        "Reminder is more than 30 minutes overdue.",

      disabled:
        "Habit is archived. Reminder disabled.",

      removed:
        "User or habit no longer exists.",

      "unsupported-channel":
        "No supported notification channel enabled.",

      skipped:
        "Reminder is no longer due or available.",
    };

    // Process each reminder individually
    for (const reminder of reminders) {
      try {
        console.log(
          "\n----------------------------------------"
        );

        console.log(
          `[Reminder Scheduler] Processing reminder: ${reminder._id}`
        );

        console.log(
          `[Reminder Scheduler] Scheduled at: ${reminder.nextRunAt.toISOString()}`
        );

        console.log(
          `[Reminder Scheduler] Current time: ${new Date().toISOString()}`
        );

        // Execute reminder
        const outcome =
          await processReminder(reminder._id);

        // Detailed outcome logging
        console.log(
          `[Reminder Scheduler] Outcome: ${outcome}`
        );

        console.log(
          `[Reminder Scheduler] Reason: ${
            outcomeMessages[outcome] ||
            "Unknown outcome."
          }`
        );

        // Update processing statistics
        switch (outcome) {
          case "both":
            stats.inApp++;
            stats.email++;
            break;

          case "in-app":
            stats.inApp++;
            break;

          case "email":
            stats.email++;
            break;

          default:
            stats.skipped++;
        }

        console.log(
          "----------------------------------------\n"
        );
      } catch (error) {
        stats.failed++;

        console.error(
          `[Reminder Scheduler] Failed ${reminder._id}:`,
          error.message
        );
      }
    }

    // Display final processing summary
    console.log(
      `[Reminder Scheduler] Processed: ${reminders.length}` +
      ` | In-app: ${stats.inApp}` +
      ` | Email queued: ${stats.email}` +
      ` | Skipped: ${stats.skipped}` +
      ` | Failed: ${stats.failed}`
    );
  } catch (error) {
    console.error(
      "[Reminder Scheduler] Error:",
      error.message
    );
  } finally {
    isRunning = false;
  }
}

// Start reminder scheduler
export function startReminderScheduler() {
  // Prevent multiple scheduler instances
  if (schedulerTask) {
    return schedulerTask;
  }

  // Run every minute
  schedulerTask = cron.schedule(
    "* * * * *",
    async () => {
      await processDueReminders();
    },
    {
      timezone: "UTC",
    }
  );

  console.log(
    "[Reminder Scheduler] Started — checking every minute."
  );

  // Immediately check pending reminders
  void processDueReminders();

  return schedulerTask;
}

// Stop reminder scheduler
export function stopReminderScheduler() {
  if (schedulerTask) {
    schedulerTask.stop();
    schedulerTask = null;

    console.log(
      "[Reminder Scheduler] Stopped."
    );
  }
}