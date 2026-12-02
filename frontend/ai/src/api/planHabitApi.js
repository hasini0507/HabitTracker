import api from "./axios.js";

export function habitNameKey(name) {
  return String(name || "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export async function getExistingHabits() {
  const response = await api.get("/habits");

  return response.data;
}

export async function importRecommendedHabits(habits) {
  const existing = await getExistingHabits();

  const names = new Set(
    existing.map((habit) =>
      habitNameKey(habit.name)
    )
  );

  const added = [];
  const skipped = [];
  const failed = [];

  for (const habit of habits) {
    const key = habitNameKey(habit.name);

    if (names.has(key)) {
      skipped.push(habit.name);
      continue;
    }

    try {
      const response = await api.post("/habits", {
        name: habit.name,
        description: habit.description,
        category: habit.category,
        frequency: habit.frequency,
        targetDays: habit.targetDays,
        icon: habit.icon,
        color: habit.color,
      });

      names.add(key);

      added.push(response.data);

    } catch (error) {
      failed.push({
        name: habit.name,
        message:
          error.response?.data?.message ||
          "Unable to add habit.",
      });
    }
  }

  return {
    added,
    skipped,
    failed,
  };
}