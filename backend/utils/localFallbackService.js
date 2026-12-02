import { format, subDays } from "date-fns";
import { calculateStreak } from "./dateHelpers.js";

const FALLBACK_CATEGORIES = [
  {
    keywords: ["time", "schedule", "plan", "manage", "organiz", "priorit", "busy", "clock"],
    suggestions: [
      {
        name: "5-Minute Daily Planning",
        description: "Spend 5 minutes every morning listing your top priorities for the day.",
        frequency: "daily",
        category: "Productivity",
        icon: "target",
        reason: "Helps organize your daily schedule and stay focused on high-priority tasks.",
      },
      {
        name: "25-Minute Focus Session",
        description: "Work on a single task for 25 minutes without interruptions.",
        frequency: "daily",
        category: "Productivity",
        icon: "sparkles",
        reason: "Builds deep focus and breaks work into manageable time blocks.",
      },
      {
        name: "Choose Top 3 Priorities",
        description: "Identify three non-negotiable tasks to complete before ending your day.",
        frequency: "daily",
        category: "Productivity",
        icon: "check",
        reason: "Prevents feeling overwhelmed by focusing on key daily outcomes.",
      },
    ],
  },
  {
    keywords: ["exercise", "fit", "gym", "workout", "walk", "run", "health", "sport", "physic", "weight", "stamina"],
    suggestions: [
      {
        name: "10-Minute Daily Walk",
        description: "Take a short brisk walk outside to get fresh air and light movement.",
        frequency: "daily",
        category: "Fitness",
        icon: "footprints",
        reason: "Boosts energy, improves mood, and builds baseline physical activity.",
      },
      {
        name: "Morning Stretching",
        description: "Do 5 minutes of full-body gentle stretches after waking up.",
        frequency: "daily",
        category: "Fitness",
        icon: "sunrise",
        reason: "Relieves muscle tension and prepares your body for the day.",
      },
      {
        name: "Short Home Workout",
        description: "Complete a simple 15-minute bodyweight routine 3 times a week.",
        frequency: "weekly",
        category: "Fitness",
        icon: "dumbbell",
        reason: "Strengthens muscles consistently without needing gym equipment.",
      },
    ],
  },
  {
    keywords: ["sleep", "rest", "bed", "night", "tired", "insomnia", "wake", "morning", "fatigue"],
    suggestions: [
      {
        name: "Fixed Bedtime Routine",
        description: "Go to sleep at the same time every night to sync your circadian rhythm.",
        frequency: "daily",
        category: "Health",
        icon: "moon",
        reason: "Improves sleep quality and energy levels throughout the day.",
      },
      {
        name: "No Screens 30 Minutes Before Bed",
        description: "Turn off phones, laptops, and TV 30 minutes before sleeping.",
        frequency: "daily",
        category: "Mindfulness",
        icon: "smartphone-off",
        reason: "Reduces blue light exposure to help you fall asleep faster.",
      },
      {
        name: "Prepare for Tomorrow Before Sleeping",
        description: "Set out clothes and organize your desk the night before.",
        frequency: "daily",
        category: "Productivity",
        icon: "target",
        reason: "Reduces morning stress and decision fatigue.",
      },
    ],
  },
  {
    keywords: ["study", "read", "book", "exam", "learn", "concept", "class", "school", "college", "grad", "subject"],
    suggestions: [
      {
        name: "25-Minute Study Session",
        description: "Dedicate a quiet 25-minute block exclusively to studying.",
        frequency: "daily",
        category: "Learning",
        icon: "book-open",
        reason: "Maintains consistent study momentum and retention.",
      },
      {
        name: "Review 3 Key Concepts",
        description: "Summarize 3 main ideas from today's study material in your own words.",
        frequency: "daily",
        category: "Learning",
        icon: "brain",
        reason: "Reinforces active recall and memory retention.",
      },
      {
        name: "10-Minute Daily Revision",
        description: "Spend 10 minutes reviewing flashcards or previous notes.",
        frequency: "daily",
        category: "Learning",
        icon: "pen-line",
        reason: "Prevents last-minute cramming before exams.",
      },
    ],
  },
  {
    keywords: ["phone", "screen", "media", "social", "scrol", "distract", "app", "reels", "tiktok", "instagram"],
    suggestions: [
      {
        name: "20-Minute Screen-Free Morning",
        description: "Avoid checking social media or email for the first 20 minutes of your day.",
        frequency: "daily",
        category: "Mindfulness",
        icon: "smartphone-off",
        reason: "Protects your morning focus and reduces immediate mental clutter.",
      },
      {
        name: "Keep Phone Away During Study",
        description: "Place your phone in another room or drawer while working.",
        frequency: "daily",
        category: "Productivity",
        icon: "phone-off",
        reason: "Eliminates cognitive interruptions and urge to check notifications.",
      },
      {
        name: "No Phone During Meals",
        description: "Eat meals mindfully without looking at screens.",
        frequency: "daily",
        category: "Mindfulness",
        icon: "utensils",
        reason: "Encourages mindfulness and healthier eating habits.",
      },
    ],
  },
];

const DEFAULT_FALLBACK_SUGGESTIONS = [
  {
    name: "Hydrate with 2L Water",
    description: "Drink a glass of water after waking up and keep a bottle nearby.",
    frequency: "daily",
    category: "Health",
    icon: "droplets",
    reason: "Keeps your mind sharp and maintains baseline physical hydration.",
  },
  {
    name: "15-Minute Evening Reflection",
    description: "Reflect on wins and challenges at the end of each day.",
    frequency: "daily",
    category: "Mindfulness",
    icon: "sparkles",
    reason: "Fosters gratitude and awareness of daily personal progress.",
  },
  {
    name: "10-Minute Daily Reading",
    description: "Read 5-10 pages of a book every day.",
    frequency: "daily",
    category: "Learning",
    icon: "book-open",
    reason: "Builds continuous learning habits in small daily steps.",
  },
];

export function getLocalFallbackSuggestions(goals = "", productiveTime = "", struggles = "", existingHabitNames = []) {
  const combinedText = `${goals} ${productiveTime} ${struggles}`.toLowerCase();
  const existingSet = new Set(existingHabitNames.map((n) => n.toLowerCase().trim()));

  const matchedSuggestions = [];

  for (const group of FALLBACK_CATEGORIES) {
    if (group.keywords.some((kw) => combinedText.includes(kw))) {
      for (const s of group.suggestions) {
        if (!existingSet.has(s.name.toLowerCase().trim())) {
          matchedSuggestions.push(s);
        }
      }
    }
  }

  for (const defaultSub of DEFAULT_FALLBACK_SUGGESTIONS) {
    if (matchedSuggestions.length >= 3) break;
    if (!existingSet.has(defaultSub.name.toLowerCase().trim()) && !matchedSuggestions.some((m) => m.name === defaultSub.name)) {
      matchedSuggestions.push(defaultSub);
    }
  }

  return matchedSuggestions.slice(0, 3);
}

export function generateOfflineWeeklyReport({ name, habits = [], logs = [] }) {
  const activeHabits = habits.filter((h) => !h.isArchived);
  if (activeHabits.length === 0) {
    return `### 📊 Weekly Performance Analysis for ${name || "User"}\n\n*No active habits found.* Create your first habit to start tracking weekly progress!`;
  }

  const today = new Date();
  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  const thisWeekKeys = [];
  for (let i = 6; i >= 0; i--) {
    const d = subDays(today, i);
    const key = format(d, "yyyy-MM-dd");
    const dayName = dayNames[d.getDay()];
    thisWeekKeys.push({ key, dayName });
  }

  const lastWeekKeys = [];
  for (let i = 13; i >= 7; i--) {
    const d = subDays(today, i);
    lastWeekKeys.push(format(d, "yyyy-MM-dd"));
  }

  const thisWeekSet = new Set(thisWeekKeys.map((item) => item.key));
  const lastWeekSet = new Set(lastWeekKeys);

  const thisWeekLogs = logs.filter((l) => thisWeekSet.has(l.completedDate));
  const lastWeekLogs = logs.filter((l) => lastWeekSet.has(l.completedDate));

  const totalHabits = activeHabits.length;
  let totalExpected = 0;

  const habitPerformance = activeHabits.map((habit) => {
    const target = habit.targetDays || (habit.frequency === "daily" ? 7 : 3);
    totalExpected += target;

    const habitLogsThisWeek = thisWeekLogs.filter(
      (l) => String(l.habit) === String(habit._id) || String(l.habitId) === String(habit._id)
    );
    const done = habitLogsThisWeek.length;
    const missed = Math.max(0, target - done);
    const rate = Math.round((done / Math.max(1, target)) * 100);

    const allKeys = logs
      .filter((l) => String(l.habit) === String(habit._id) || String(l.habitId) === String(habit._id))
      .map((l) => l.completedDate);
    const streak = calculateStreak(allKeys);

    return {
      habit,
      name: habit.name,
      done,
      target,
      missed,
      rate,
      streak: streak.current,
    };
  });

  const totalCompletions = thisWeekLogs.length;
  const lastWeekCompletions = lastWeekLogs.length;
  const overallRate = totalExpected > 0 ? Math.min(100, Math.round((totalCompletions / totalExpected) * 100)) : 0;
  const trendDelta = totalCompletions - lastWeekCompletions;

  const dayCounts = {};
  thisWeekKeys.forEach(({ dayName }) => (dayCounts[dayName] = 0));
  thisWeekLogs.forEach((l) => {
    const found = thisWeekKeys.find((item) => item.key === l.completedDate);
    if (found) {
      dayCounts[found.dayName] = (dayCounts[found.dayName] || 0) + 1;
    }
  });

  const sortedDays = Object.entries(dayCounts).sort((a, b) => b[1] - a[1]);
  const bestDay = sortedDays[0];
  const lowestDay = sortedDays[sortedDays.length - 1];

  const sortedByRate = [...habitPerformance].sort((a, b) => b.rate - a.rate);
  const mostConsistent = sortedByRate[0];

  const sortedByMissed = [...habitPerformance].sort((a, b) => b.missed - a.missed);
  const mostMissed = sortedByMissed[0]?.missed > 0 ? sortedByMissed[0] : null;

  const activeStreaks = habitPerformance.filter((h) => h.streak > 0);

  let report = `### 📊 Weekly Performance Analysis for ${name || "User"}\n\n`;

  report += `**Overview:**\n`;
  report += `- **Overall Completion Rate:** ${overallRate}% (${totalCompletions} of ${totalExpected} expected completions)\n`;
  report += `- **Active Habits Tracked:** ${totalHabits}\n`;
  if (lastWeekCompletions > 0) {
    const sign = trendDelta >= 0 ? "+" : "";
    report += `- **Week-over-Week Trend:** ${sign}${trendDelta} completions vs previous week\n`;
  }
  report += `\n`;

  report += `**Highlights & Consistency:**\n`;
  if (bestDay && bestDay[1] > 0) {
    report += `- **Best Performing Day:** **${bestDay[0]}** with ${bestDay[1]} completed habit${bestDay[1] > 1 ? "s" : ""}.\n`;
  }
  if (lowestDay && sortedDays.length > 1) {
    report += `- **Lowest Activity Day:** **${lowestDay[0]}** with ${lowestDay[1]} completion${lowestDay[1] === 1 ? "" : "s"}.\n`;
  }
  if (mostConsistent && mostConsistent.done > 0) {
    report += `- **Most Consistent Habit:** **${mostConsistent.name}** (${mostConsistent.done}/${mostConsistent.target} target met — ${mostConsistent.rate}%).\n`;
  }
  if (activeStreaks.length > 0) {
    const streakList = activeStreaks.map((s) => `${s.name} (${s.streak}d🔥)`).join(", ");
    report += `- **Active Streaks:** ${streakList}\n`;
  }
  report += `\n`;

  if (mostMissed) {
    report += `**Areas for Focus:**\n`;
    report += `- **Habit Needing Attention:** **${mostMissed.name}** (${mostMissed.missed} missed target slot${mostMissed.missed > 1 ? "s" : ""} this week).\n\n`;
  }

  report += `**Practical Recommendation:**\n`;
  if (overallRate >= 80) {
    report += `Outstanding consistency this week! Maintain your momentum by staying disciplined on ${lowestDay ? lowestDay[0] : "busy days"}.`;
  } else if (overallRate >= 50) {
    report += `Good progress! To boost your completion rate next week, try scheduling your habit "${mostMissed ? mostMissed.name : mostConsistent?.name || "primary habit"}" earlier in the day.`;
  } else {
    report += `Focus on small wins next week. Pick 1 key habit to complete consistently for 3 straight days to rebuild your momentum.`;
  }

  return report;
}
