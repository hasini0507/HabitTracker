import { addDays, differenceInCalendarDays, format, subDays } from "date-fns";

export const dateKey = (date = new Date()) => format(date, "yyyy-MM-dd");
export const isDateKey = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || "") && !Number.isNaN(new Date(`${value}T12:00:00`).valueOf());
export const calendarKeys = (start, end) => {
  const keys = [];
  for (let cursor = new Date(`${start}T12:00:00`), last = new Date(`${end}T12:00:00`); cursor <= last; cursor = addDays(cursor, 1)) keys.push(dateKey(cursor));
  return keys;
};

export function calculateStreak(keys, today = dateKey()) {
  const dates = [...new Set(keys)].sort();
  if (!dates.length) return { current: 0, longest: 0, active: false };
  let longest = 0, run = 0, previous;
  for (const key of dates) {
    run = previous && differenceInCalendarDays(new Date(`${key}T12:00:00`), new Date(`${previous}T12:00:00`)) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run); previous = key;
  }
  let cursor = today;
  if (!dates.includes(cursor)) cursor = dateKey(subDays(new Date(`${today}T12:00:00`), 1));
  let current = 0;
  const completed = new Set(dates);
  while (completed.has(cursor)) { current += 1; cursor = dateKey(subDays(new Date(`${cursor}T12:00:00`), 1)); }
  return { current, longest, active: current > 0 };
}

export function buildStats(habits, logs, days = 30) {
  const end = dateKey(); const start = dateKey(subDays(new Date(), days - 1));
  const windowLogs = logs.filter((log) => log.completedDate >= start && log.completedDate <= end);
  const perHabit = habits.filter((habit) => !habit.isArchived).map((habit) => {
    const keys = logs.filter((log) => String(log.habit) === String(habit._id) || String(log.habitId) === String(habit._id)).map((log) => log.completedDate);
    const inWindow = keys.filter((key) => key >= start && key <= end);
    const streak = calculateStreak(keys);
    return { habitId: habit._id, name: habit.name, icon: habit.icon, color: habit.color, category: habit.category, completions30d: inWindow.length, currentStreak: streak.current, longestStreak: streak.longest, completionRate: Math.round((inWindow.length / Math.max(1, days)) * 100) };
  });
  return { start, end, totalCompletions: windowLogs.length, perHabit, days: calendarKeys(start, end) };
}
