import { DateTime } from "luxon";

import Habit from "../models/Habit.js";
import HabitLog from "../models/HabitLog.js";

function percentage(value, total) {
  if (!total) return 0;

  return Math.min(
    100,
    Math.round((value / total) * 100)
  );
}

function daysBetween(start, end) {
  if (start > end) return 0;

  return (
    Math.round(end.diff(start, "days").days) + 1
  );
}

export async function calculateGoalProgress(plan) {
  const timezone = plan.timezone || "UTC";

  const today = DateTime.now()
    .setZone(timezone)
    .startOf("day");

  const start = DateTime.fromISO(
    plan.startDate,
    { zone: timezone }
  ).startOf("day");

  const end = DateTime.fromISO(
    plan.endDate,
    { zone: timezone }
  ).startOf("day");

  let effectiveToday = today;

  if (
    plan.status === "abandoned" &&
    plan.abandonedAt
  ) {
    effectiveToday = DateTime.fromJSDate(
      new Date(plan.abandonedAt),
      { zone: timezone }
    ).startOf("day");
  }

  if (
    plan.status === "completed" &&
    plan.completedAt
  ) {
    effectiveToday = DateTime.fromJSDate(
      new Date(plan.completedAt),
      { zone: timezone }
    ).startOf("day");
  }

  const cutoff =
    effectiveToday > end
      ? end
      : effectiveToday;

  const habitIds = plan.habits.map(
    (item) => item.habit
  );

  const [existingHabits, logs] =
    await Promise.all([
      Habit.find({
        user: plan.user,
        _id: { $in: habitIds },
      })
        .select("_id name isArchived")
        .lean(),

      HabitLog.find({
        user: plan.user,
        habit: { $in: habitIds },
        completed: true,
        completedDate: {
          $gte: plan.startDate,
          $lte: cutoff.toISODate(),
        },
      })
        .select("habit completedDate")
        .lean(),
    ]);

  const existingMap = new Map(
    existingHabits.map((habit) => [
      String(habit._id),
      habit,
    ])
  );

  const logsByHabit = new Map();

  for (const log of logs) {
    const key = String(log.habit);

    if (!logsByHabit.has(key)) {
      logsByHabit.set(key, new Set());
    }

    logsByHabit
      .get(key)
      .add(log.completedDate);
  }

  let totalTarget = 0;
  let totalCompleted = 0;
  let totalExpectedToDate = 0;

  const habits = plan.habits.map((item) => {
    const id = String(item.habit);

    const existing = existingMap.get(id);

    const completedDates =
      logsByHabit.get(id) || new Set();

    const linked = DateTime.fromISO(
      item.linkedDate,
      { zone: timezone }
    ).startOf("day");

    const habitStart =
      linked > start ? linked : start;

    const weeklyTarget =
      item.frequency === "daily"
        ? 7
        : item.targetDays;

    let target = 0;
    let completed = 0;
    let expectedToDate = 0;

    // Divide the plan into seven-day periods.

    for (
      let weekStart = start;
      weekStart <= end;
      weekStart = weekStart.plus({ days: 7 })
    ) {
      const proposedEnd =
        weekStart.plus({ days: 6 });

      const weekEnd =
        proposedEnd > end
          ? end
          : proposedEnd;

      const eligibleStart =
        habitStart > weekStart
          ? habitStart
          : weekStart;

      const eligibleDays = daysBetween(
        eligibleStart,
        weekEnd
      );

      if (!eligibleDays) continue;

      const weekTarget = Math.ceil(
        (eligibleDays * weeklyTarget) / 7
      );

      target += weekTarget;

      const elapsedEnd =
        cutoff < weekEnd
          ? cutoff
          : weekEnd;

      const elapsedDays = daysBetween(
        eligibleStart,
        elapsedEnd
      );

      expectedToDate += Math.ceil(
        (elapsedDays * weeklyTarget) / 7
      );

      let weekCompleted = 0;

      for (
        let day = eligibleStart;
        day <= elapsedEnd;
        day = day.plus({ days: 1 })
      ) {
        if (
          completedDates.has(day.toISODate())
        ) {
          weekCompleted++;
        }
      }

      completed += Math.min(
        weekCompleted,
        weekTarget
      );
    }

    totalTarget += target;
    totalCompleted += completed;
    totalExpectedToDate += expectedToDate;

    return {
      habitId: id,

      name: existing?.name || item.name,

      frequency: item.frequency,

      targetDays: item.targetDays,

      target,

      completed,

      progress: percentage(
        completed,
        target
      ),

      consistency: percentage(
        completed,
        expectedToDate
      ),

      isArchived:
        existing?.isArchived || false,

      isDeleted: !existing,
    };
  });

  const elapsedDays = Math.min(
    plan.duration,
    daysBetween(start, cutoff)
  );

  return {
    goalId: plan._id,

    goal: plan.goal,

    status: plan.status,

    duration: plan.duration,

    startDate: plan.startDate,

    endDate: plan.endDate,

    elapsedDays,

    remainingDays: Math.max(
      0,
      plan.duration - elapsedDays
    ),

    totalHabits: habits.length,

    totalTarget,

    totalCompleted,

    totalExpectedToDate,

    progress: percentage(
      totalCompleted,
      totalTarget
    ),

    consistency: percentage(
      totalCompleted,
      totalExpectedToDate
    ),

    periodEnded: today > end,

    habits,
  };
}