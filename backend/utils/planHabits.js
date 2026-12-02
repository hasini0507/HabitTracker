const COLORS = {
  Fitness: "#f97316",
  Health: "#22c55e",
  Learning: "#3b82f6",
  Productivity: "#8b5cf6",
  Mindfulness: "#14b8a6",
  General: "#f59e0b",
};

export function normalizeHabitName(name) {
  return String(name || "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function normalizePlanHabits(habits) {
  if (!Array.isArray(habits)) return [];

  const seen = new Set();

  return habits
    .filter(
      (habit) =>
        habit &&
        typeof habit.name === "string" &&
        habit.name.trim()
    )
    .map((habit) => {
      const targetDays = Math.min(
        7,
        Math.max(
          1,
          Math.round(Number(habit.targetDays) || 7)
        )
      );

      const category =
        typeof habit.category === "string"
          ? habit.category.trim().slice(0, 50) || "General"
          : "General";

      return {
        name: habit.name.trim().slice(0, 120),

        description: String(
          habit.description || ""
        ).trim().slice(0, 500),

        category,

        frequency:
          targetDays === 7 ? "daily" : "weekly",

        targetDays,

        icon: String(
          habit.icon || "🎯"
        ).slice(0, 16),

        color: /^#[0-9a-f]{6}$/i.test(
          habit.color || ""
        )
          ? habit.color
          : COLORS[category] || COLORS.General,
      };
    })
    .filter((habit) => {
      const key = normalizeHabitName(habit.name);

      if (seen.has(key)) return false;

      seen.add(key);

      return true;
    })
    .slice(0, 8);
}