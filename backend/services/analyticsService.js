import { DateTime } from "luxon";
import { calculateStreak } from "../utils/dateHelpers.js";

const round = (value) => Math.round(value * 10) / 10;

function rate(completed, expected) {
  return expected > 0
    ? round((completed / expected) * 100)
    : 0;
}

export function buildAnalytics({
  habits,
  logs,
  start,
  end,
  timezone = "UTC",
}) {
  const first = DateTime.fromISO(start, {
    zone: timezone,
  });

  const last = DateTime.fromISO(end, {
    zone: timezone,
  });

  const dates = [];

  for (
    let day = first;
    day <= last;
    day = day.plus({ days: 1 })
  ) {
    dates.push(day.toISODate());
  }

  const activeHabits = habits.filter(
    (habit) => !habit.isArchived
  );

  const logsByHabit = new Map();

  for (const log of logs) {
    if (log.completed !== true) continue;

    const id = String(log.habit);

    if (!logsByHabit.has(id)) {
      logsByHabit.set(id, new Set());
    }

    logsByHabit.get(id).add(log.completedDate);
  }

  const daily = dates.map((date) => ({
    date,
    completed: 0,
    eligibleHabits: 0,
    completionRate: 0,
  }));

  const dailyMap = new Map(
    daily.map((day) => [day.date, day])
  );

  const categoryMap = new Map();

  const perHabit = activeHabits.map((habit) => {
    const habitId = String(habit._id);

    const createdDate = habit.createdAt
      ? DateTime.fromJSDate(
          new Date(habit.createdAt),
          { zone: timezone }
        ).toISODate()
      : start;

    const eligibleDates = dates.filter(
      (date) => date >= createdDate
    );

    const keys = [
      ...(logsByHabit.get(habitId) || []),
    ].filter(
      (date) => date >= createdDate && date <= end
    );

    const completedSet = new Set(keys);

    const completedDates = eligibleDates.filter(
      (date) => completedSet.has(date)
    );

    const completions = completedDates.length;

    const targetDays =
      habit.frequency === "weekly"
        ? Math.min(
            7,
            Math.max(1, Number(habit.targetDays) || 1)
          )
        : 7;

    const expected =
      habit.frequency === "weekly"
        ? round((eligibleDates.length * targetDays) / 7)
        : eligibleDates.length;

    const completionRate = Math.min(
      100,
      rate(completions, expected)
    );

    const streak = calculateStreak(keys, end);

    for (const date of eligibleDates) {
      const day = dailyMap.get(date);

      day.eligibleHabits += 1;

      if (completedSet.has(date)) {
        day.completed += 1;
      }
    }

    const category = habit.category || "Other";

    categoryMap.set(
      category,
      (categoryMap.get(category) || 0) + completions
    );

    return {
      habitId,
      name: habit.name,
      icon: habit.icon,
      color: habit.color,
      category,
      frequency: habit.frequency,
      targetDays,
      eligibleDays: eligibleDates.length,
      completions,
      expected,
      completionRate,
      currentStreak: streak.current,
      longestStreak: streak.longest,
    };
  });

  for (const day of daily) {
    day.completionRate = rate(
      day.completed,
      day.eligibleHabits
    );
  }

  const totalCompletions = perHabit.reduce(
    (sum, habit) => sum + habit.completions,
    0
  );

  const totalExpected = perHabit.reduce(
    (sum, habit) => sum + habit.expected,
    0
  );

  const creditedCompletions = perHabit.reduce(
    (sum, habit) =>
      sum + Math.min(habit.completions, habit.expected),
    0
  );

  const currentStreak = Math.max(
    0,
    ...perHabit.map((habit) => habit.currentStreak)
  );

  const longestStreak = Math.max(
    0,
    ...perHabit.map((habit) => habit.longestStreak)
  );

  const perfectDays = daily.filter(
    (day) =>
      day.eligibleHabits > 0 &&
      day.completed === day.eligibleHabits
  ).length;

  const categories = Array.from(
    categoryMap.entries()
  ).map(([name, value]) => ({
    name,
    value,
  }));

  const weeklyPerformance = Array.from(
    { length: 7 },
    (_, index) => ({
      day: [
        "Mon", "Tue", "Wed", "Thu",
        "Fri", "Sat", "Sun",
      ][index],
      completed: 0,
      eligible: 0,
      completionRate: 0,
    })
  );

  for (const day of daily) {
    const weekday = DateTime.fromISO(day.date, {
      zone: timezone,
    }).weekday;

    const entry = weeklyPerformance[weekday - 1];

    entry.completed += day.completed;
    entry.eligible += day.eligibleHabits;
  }

  for (const entry of weeklyPerformance) {
    entry.completionRate = rate(
      entry.completed,
      entry.eligible
    );
  }

  return {
    period: {
      start,
      end,
      days: dates.length,
      timezone,
    },

    summary: {
      activeHabits: activeHabits.length,
      totalCompletions,
      totalExpected: round(totalExpected),
      completionRate: rate(
        creditedCompletions,
        totalExpected
      ),
      currentStreak,
      longestStreak,
      perfectDays,
      averageDailyCompletions: round(
        totalCompletions / Math.max(1, dates.length)
      ),
    },

    daily,

    heatmap: daily.map((day) => ({
      date: day.date,
      count: day.completed,
      rate: day.completionRate,
    })),

    categories,
    weeklyPerformance,

    perHabit: perHabit.sort(
      (a, b) => b.completionRate - a.completionRate
    ),
  };
}