function escapeCSV(value) {
  let text = String(value ?? "");

  // Prevent spreadsheet formula injection
  if (/^[\s]*[=+\-@]/.test(text)) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

export function exportAnalyticsCSV(analytics) {
  if (!analytics) return;

  const rows = [
    ["Habit Analytics Report"],
    ["Start Date", analytics.period.start],
    ["End Date", analytics.period.end],
    ["Timezone", analytics.period.timezone],
    [],
    ["Summary"],
    ["Active Habits", analytics.summary.activeHabits],
    ["Total Completions", analytics.summary.totalCompletions],
    ["Completion Rate (%)", analytics.summary.completionRate],
    ["Longest Streak", analytics.summary.longestStreak],
    ["Perfect Days", analytics.summary.perfectDays],
    [],
    [
      "Habit",
      "Category",
      "Frequency",
      "Completions",
      "Expected Completions",
      "Completion Rate (%)",
      "Current Streak",
      "Longest Streak",
    ],
    ...analytics.perHabit.map((habit) => [
      habit.name,
      habit.category,
      habit.frequency,
      habit.completions,
      habit.expected,
      habit.completionRate,
      habit.currentStreak,
      habit.longestStreak,
    ]),
    [],
    ["Date", "Completions", "Activity Rate (%)"],
    ...analytics.daily.map((day) => [
      day.date,
      day.completed,
      day.completionRate,
    ]),
  ];

  const csv = rows
    .map((row) => row.map(escapeCSV).join(","))
    .join("\r\n");

  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download =
    `habit-analytics-${analytics.period.start}` +
    `-to-${analytics.period.end}.csv`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}