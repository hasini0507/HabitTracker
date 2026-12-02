import { DateTime } from "luxon";

import Habit from "../models/Habit.js";
import HabitLog from "../models/HabitLog.js";

import {
  buildAnalytics,
} from "../services/analyticsService.js";

export async function getAnalytics(req, res) {
  try {
    const userId = req.user._id;
    const timezone = req.user.timezone || "UTC";

    const now = DateTime.now().setZone(timezone);

    if (!now.isValid) {
      return res.status(400).json({
        message: "Invalid user timezone.",
      });
    }

    const today = now.toISODate();

    const days = Number(req.query.days ?? 30);

    if (
      !Number.isInteger(days) ||
      days < 1 ||
      days > 365
    ) {
      return res.status(400).json({
        message: "Days must be between 1 and 365.",
      });
    }

    const start =
      req.query.start ??
      now.minus({ days: days - 1 }).toISODate();

    const end = req.query.end ?? today;

    const validDate = (value) => {
      if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
      ) {
        return false;
      }

      return DateTime.fromISO(value, {
        zone: timezone,
      }).isValid;
    };

    if (!validDate(start) || !validDate(end)) {
      return res.status(400).json({
        message: "Dates must use YYYY-MM-DD format.",
      });
    }

    if (start > end || end > today) {
      return res.status(400).json({
        message: "Invalid analytics date range.",
      });
    }

    const first = DateTime.fromISO(start, {
      zone: timezone,
    });

    const last = DateTime.fromISO(end, {
      zone: timezone,
    });

    const periodDays =
      Math.round(last.diff(first, "days").days) + 1;

    if (periodDays > 365) {
      return res.status(400).json({
        message: "Maximum analytics range is 365 days.",
      });
    }

    const previousEnd = first
      .minus({ days: 1 })
      .toISODate();

    const previousStart = first
      .minus({ days: periodDays })
      .toISODate();

    const habits = await Habit.find({
      user: userId,
      isArchived: false,
    })
      .select(
        "_id name icon color category frequency " +
        "targetDays isArchived createdAt"
      )
      .lean();

    const logs = await HabitLog.find({
      user: userId,
      habit: {
        $in: habits.map((habit) => habit._id),
      },
      completed: true,
      completedDate: {
        $lte: end,
      },
    })
      .select("habit completedDate completed")
      .lean();

    const current = buildAnalytics({
      habits,
      logs,
      start,
      end,
      timezone,
    });

    const previous = buildAnalytics({
      habits,
      logs,
      start: previousStart,
      end: previousEnd,
      timezone,
    });

    return res.json({
      ...current,

      comparison: {
        previousPeriod: previous.period,
        previousCompletionRate:
          previous.summary.completionRate,

        completionRateChange:
          Math.round(
            (
              current.summary.completionRate -
              previous.summary.completionRate
            ) * 10
          ) / 10,

        previousCompletions:
          previous.summary.totalCompletions,

        completionsChange:
          current.summary.totalCompletions -
          previous.summary.totalCompletions,
      },
    });

  } catch (error) {
    console.error(
      "[Analytics Controller]",
      error.message
    );

    return res.status(500).json({
      message: "Unable to load analytics.",
    });
  }
}