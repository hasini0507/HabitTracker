import "dotenv/config";
import mongoose from "mongoose";

import { connectDatabase } from "../config/db.js";
import User from "../models/User.js";
import Reminder from "../models/Reminder.js";
import { calculateNextRunAt } from "../utils/reminderSchedule.js";

const TIMEZONE = "Asia/Kolkata";
const apply = process.argv.includes("--apply");

async function fixTimezone() {
  try {
    await connectDatabase();

    console.log("Database:", mongoose.connection.name);
    console.log("Target timezone:", TIMEZONE);

    const users = await User.countDocuments({
      timezone: { $ne: TIMEZONE },
    });

    console.log("Users requiring update:", users);

    const reminders = await Reminder.find({
      enabled: true,
    }).lean();

    const operations = reminders.map((reminder) => ({
      updateOne: {
        filter: {
          _id: reminder._id,
          updatedAt: reminder.updatedAt,
          enabled: true,
        },
        update: {
          $set: {
            nextRunAt: calculateNextRunAt({
              time: reminder.time,
              frequency: reminder.frequency,
              daysOfWeek: reminder.daysOfWeek,
              timezone: TIMEZONE,
              from: new Date(),
            }),
          },
        },
      },
    }));

    console.log(
      "Reminder schedules to recalculate:",
      operations.length
    );

    if (!apply) {
      console.log("\nPreview completed.");
      console.log("No database changes were made.");
      console.log("Run with --apply to save changes.");
      return;
    }

    const result = await User.updateMany(
      { timezone: { $ne: TIMEZONE } },
      { $set: { timezone: TIMEZONE } }
    );

    console.log("Users updated:", result.modifiedCount);

    if (operations.length > 0) {
      const updated = await Reminder.bulkWrite(operations);

      console.log(
        "Reminders updated:",
        updated.modifiedCount
      );

      console.log(
        "Reminders matched:",
        updated.matchedCount
      );

      if (updated.matchedCount !== operations.length) {
        console.warn(
          "Some reminders changed during migration. Review them before resuming cron jobs."
        );
        process.exitCode = 1;
        return;
      }
    }

    console.log("\nTimezone migration completed successfully!");
    console.log("All user timezones are now Asia/Kolkata.");

  } catch (error) {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
  }
}

fixTimezone();