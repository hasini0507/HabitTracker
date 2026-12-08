
import { DateTime } from "luxon";

export function calculateNextRunAt({
  time,
  frequency = "daily",
  daysOfWeek = [0, 1, 2, 3, 4, 5, 6],
 timezone = "Asia/Kolkata",
  from = new Date(),
}) {
  if (
    typeof time !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  ) {
    throw new Error("Invalid reminder time.");
  }

  if (!["daily", "weekly"].includes(frequency)) {
    throw new Error("Invalid reminder frequency.");
  }

  if (
    frequency === "weekly" &&
    (
      !Array.isArray(daysOfWeek) ||
      daysOfWeek.length === 0 ||
      !daysOfWeek.every(
        (day) =>
          Number.isInteger(day) &&
          day >= 0 &&
          day <= 6
      )
    )
  ) {
    throw new Error("Invalid reminder days.");
  }

  const now = DateTime.fromJSDate(from, {
    zone: timezone,
  });

  if (!now.isValid) {
    throw new Error("Invalid timezone or date.");
  }

  const [hour, minute] = time
    .split(":")
    .map(Number);

  // Search today and the next seven days
  for (let offset = 0; offset <= 7; offset++) {
    const day = now
      .startOf("day")
      .plus({ days: offset });

    // Luxon uses Monday = 1 and Sunday = 7
    // Convert to Sunday = 0 and Saturday = 6
    const weekday = day.weekday % 7;

    if (
      frequency === "weekly" &&
      !daysOfWeek.includes(weekday)
    ) {
      continue;
    }

    const candidate = day.set({
      hour,
      minute,
      second: 0,
      millisecond: 0,
    });

    if (!candidate.isValid) {
      continue;
    }

    // Handle ambiguous times during daylight saving
    const possibleTimes =
      candidate.getPossibleOffsets();

    const validTimes = possibleTimes
      .filter(
        (value) =>
          value.toMillis() > now.toMillis()
      )
      .sort(
        (a, b) =>
          a.toMillis() - b.toMillis()
      );

    if (validTimes.length > 0) {
      return validTimes[0]
        .toUTC()
        .toJSDate();
    }
  }

  throw new Error(
    "Unable to calculate the next reminder time."
  );
}
