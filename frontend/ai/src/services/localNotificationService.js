import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

export const isAndroidApp = () =>
  Capacitor.isNativePlatform() &&
  Capacitor.getPlatform() === "android";

export const REMINDER_CHANNEL_ID = "habit-reminders";

const IST_OFFSET = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_SCHEDULE_DAYS = 30;

// ==========================================
// PERMISSIONS
// ==========================================

export async function requestNotificationPermission() {
  if (!isAndroidApp()) return false;

  let permission =
    await LocalNotifications.checkPermissions();

  if (permission.display !== "granted") {
    permission =
      await LocalNotifications.requestPermissions();
  }

  return permission.display === "granted";
}

export async function createReminderChannel() {
  if (!isAndroidApp()) return;

  await LocalNotifications.createChannel({
    id: REMINDER_CHANNEL_ID,
    name: "Habit Reminders",
    description: "Daily and weekly habit reminders",
    importance: 5,
    visibility: 0,
    vibration: true,
    lights: true,
  });
}

export async function checkExactAlarmPermission() {
  if (!isAndroidApp()) return false;

  const result =
    await LocalNotifications.checkExactNotificationSetting();

  return result.exact_alarm === "granted";
}

export async function openExactAlarmSettings() {
  if (!isAndroidApp()) return;

  await LocalNotifications.changeExactNotificationSetting();
}

export async function initializeLocalNotifications() {
  if (!isAndroidApp()) return false;

  const granted =
    await requestNotificationPermission();

  if (!granted) return false;

  await createReminderChannel();

  return true;
}

// ==========================================
// GENERATE UNIQUE NOTIFICATION ID
// ==========================================

function generateNotificationId(value) {
  let hash = 0;

  for (let i = 0; i < value.length; i++) {
    hash = Math.imul(31, hash) + value.charCodeAt(i);
    hash |= 0;
  }

  return (hash >>> 0) % 2147483646 + 1;
}

// ==========================================
// IST DATE HELPERS
// ==========================================

function getISTDayStart(timestamp = Date.now()) {
  const date = new Date(timestamp + IST_OFFSET);

  return Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  );
}

function getDateKey(timestamp) {
  return new Date(timestamp)
    .toISOString()
    .slice(0, 10);
}

// ==========================================
// CANCEL HABIT NOTIFICATIONS
// ==========================================

export async function cancelHabitNotifications() {
  if (!isAndroidApp()) return;

  const { notifications } =
    await LocalNotifications.getPending();

  const pending = notifications
    .filter(
      (item) =>
        item.extra?.type === "habit_reminder"
    )
    .map((item) => ({ id: item.id }));

  if (pending.length) {
    await LocalNotifications.cancel({
      notifications: pending,
    });
  }
}

// ==========================================
// BUILD OFFLINE NOTIFICATION SCHEDULE
// ==========================================

function buildNotifications(
  reminders,
  userId,
  completedHabitIds = []
) {
  const now = Date.now();
  const today = getISTDayStart(now);
  const todayKey = getDateKey(today);

  const completed = new Set(
    completedHabitIds.map(String)
  );

  const notifications = [];
  const usedIds = new Set([999999]);

  for (const reminder of reminders) {
    if (
      !reminder.enabled ||
      !reminder.channels?.browser ||
      !reminder.habit ||
      reminder.habit.isArchived
    ) {
      continue;
    }

    if (
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(
        reminder.time
      )
    ) {
      continue;
    }

    const habitId = String(reminder.habit._id);

    const [hour, minute] =
      reminder.time.split(":").map(Number);

    for (
      let offset = 0;
      offset < MAX_SCHEDULE_DAYS;
      offset++
    ) {
      const day = today + offset * DAY_MS;

      const dateKey = getDateKey(day);

      const weekday =
        new Date(day).getUTCDay();

      if (
        reminder.frequency === "weekly" &&
        !reminder.daysOfWeek?.includes(weekday)
      ) {
        continue;
      }

      if (
        dateKey === todayKey &&
        completed.has(habitId)
      ) {
        continue;
      }

      const scheduledAt =
        day +
        hour * 60 * 60 * 1000 +
        minute * 60 * 1000 -
        IST_OFFSET;

      if (scheduledAt <= now) continue;

      let id = generateNotificationId(
        `${userId}:${reminder._id}:${dateKey}`
      );

      while (usedIds.has(id)) {
        id = id >= 2147483646 ? 1 : id + 1;
      }

      usedIds.add(id);

      notifications.push({
        id,

        title: `${reminder.habit.icon || "🔔"} ${
          reminder.habit.name || "Habit Reminder"
        }`,

        body:
          reminder.message ||
          "It's time to complete your habit!",

        channelId: REMINDER_CHANNEL_ID,

        schedule: {
          at: new Date(scheduledAt),
          allowWhileIdle: true,
        },

        extra: {
          type: "habit_reminder",
          userId: String(userId),
          habitId,
          reminderId: String(reminder._id),
          scheduledDate: dateKey,
          scheduledAt,
        },
      });
    }
  }

  return notifications.sort(
    (a, b) => a.extra.scheduledAt - b.extra.scheduledAt
  );
}

// ==========================================
// SYNCHRONIZE OFFLINE NOTIFICATIONS
// ==========================================

export async function syncHabitNotifications(
  reminders,
  userId,
  completedHabitIds = [],
  isCurrent = () => true
) {
  if (!isAndroidApp() || !isCurrent()) return;

  if (!Array.isArray(reminders)) {
    throw new Error("Invalid reminder list.");
  }

  const permission =
    await LocalNotifications.checkPermissions();

  if (permission.display !== "granted") return;

  await createReminderChannel();

  const notifications = buildNotifications(
    reminders,
    userId,
    completedHabitIds
  );

  if (!isCurrent()) return;

  const { notifications: pending } =
    await LocalNotifications.getPending();

  const existing = pending.filter(
    (item) =>
      item.extra?.type === "habit_reminder"
  );

  const desired = new Map(
    notifications.map((item) => [item.id, item])
  );

  const unchanged = new Set();

  const obsolete = existing.filter((item) => {
    const next = desired.get(item.id);

    const matches =
      next &&
      item.title === next.title &&
      item.body === next.body &&
      item.extra?.userId === next.extra.userId &&
      item.extra?.scheduledAt ===
        next.extra.scheduledAt;

    if (matches) {
      unchanged.add(item.id);
    }

    return !matches;
  });

  if (!isCurrent()) return;

  if (obsolete.length) {
    await LocalNotifications.cancel({
      notifications: obsolete.map(
        (item) => ({ id: item.id })
      ),
    });
  }

  const newNotifications = notifications.filter(
    (item) =>
      !unchanged.has(item.id) &&
      item.extra.scheduledAt > Date.now()
  );

  if (!isCurrent()) return;

  if (newNotifications.length) {
    await LocalNotifications.schedule({
      notifications: newNotifications,
    });
  }

  console.log(
    "[Offline Reminders] Scheduled:",
    notifications.length
  );

  return notifications.length;
}

// ==========================================
// TEST NOTIFICATION
// ==========================================

export async function scheduleTestNotification() {
  const ready =
    await initializeLocalNotifications();

  if (!ready) return false;

  await LocalNotifications.cancel({
    notifications: [{ id: 999999 }],
  });

  await LocalNotifications.schedule({
    notifications: [
      {
        id: 999999,
        title: "Habit Reminder 🔔",
        body: "Offline notifications are working!",
        channelId: REMINDER_CHANNEL_ID,

        schedule: {
          at: new Date(Date.now() + 15000),
          allowWhileIdle: true,
        },

        extra: {
          type: "habit_reminder_test",
        },
      },
    ],
  });

  return true;
}