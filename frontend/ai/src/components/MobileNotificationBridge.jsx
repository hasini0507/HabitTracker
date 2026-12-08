import { useEffect } from "react";
import { App as CapacitorApp } from "@capacitor/app";

import { useAuth } from "../context/AuthContext.jsx";
import { getReminders } from "../api/reminderApi.js";
import api from "../api/axios.js";

import {
  isAndroidApp,
  syncHabitNotifications,
  cancelHabitNotifications,
} from "../services/localNotificationService.js";

let notificationQueue = Promise.resolve();

function enqueue(task) {
  notificationQueue = notificationQueue
    .catch(() => {})
    .then(task)
    .catch((error) => {
      console.error("[Mobile Notifications]", error);
    });

  return notificationQueue;
}

// Get today's date in IST
function getISTDate() {
  return new Date(Date.now() + 330 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

// Retrieve completed habits for today
async function getCompletedHabitIds() {
  const today = getISTDate();

  const response = await api.get("/logs/range", {
    params: {
      start: today,
      end: today,
    },
    timeout: 15000,
  });

  if (!Array.isArray(response.data)) {
    throw new Error("Invalid habit log response.");
  }

  return response.data
    .filter((log) => log.completed === true)
    .map((log) => log.habitId || log.habit)
    .filter(Boolean)
    .map(String);
}

export default function MobileNotificationBridge() {
  const { user, loading } = useAuth();

  const userId = user?._id || user?.id;

  useEffect(() => {
    if (!isAndroidApp() || loading) return;

    let disposed = false;
    let syncing = false;
    let syncAgain = false;

    const token = localStorage.getItem("token");

    const isCurrent = () =>
      !disposed &&
      localStorage.getItem("token") === token;

    if (!userId || !token) {
      enqueue(cancelHabitNotifications);
      return;
    }

    async function synchronize() {
      if (!isCurrent()) return;

      if (syncing) {
        syncAgain = true;
        return;
      }

      syncing = true;

      try {
        await enqueue(async () => {
          if (!isCurrent()) return;

          try {
            const [response, completedHabitIds] =
              await Promise.all([
                getReminders(),
                getCompletedHabitIds(),
              ]);

            if (!isCurrent()) return;

            if (!Array.isArray(response.reminders)) {
              throw new Error(
                "Invalid reminder response."
              );
            }

            await syncHabitNotifications(
              response.reminders,
              userId,
              completedHabitIds,
              isCurrent
            );

            console.log(
              "[Offline Reminders] Sync completed."
            );
          } catch (error) {
            if (
              error.response?.status === 401 &&
              !localStorage.getItem("token")
            ) {
              await cancelHabitNotifications();
            }

            console.warn(
              "[Offline Reminders] Sync failed:",
              error.message
            );
          }
        });
      } finally {
        syncing = false;

        if (syncAgain && isCurrent()) {
          syncAgain = false;
          synchronize();
        }
      }
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        synchronize();
      }
    }

    const listener = CapacitorApp.addListener(
      "appStateChange",
      ({ isActive }) => {
        if (isActive) synchronize();
      }
    );

    window.addEventListener(
      "habit-reminders-changed",
      synchronize
    );

    window.addEventListener(
      "habit-logs-changed",
      synchronize
    );

    window.addEventListener(
      "online",
      synchronize
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        synchronize();
      }
    }, 60000);

    synchronize();

    return () => {
      disposed = true;

      clearInterval(interval);

      listener
        .then((handle) => handle.remove())
        .catch(console.error);

      window.removeEventListener(
        "habit-reminders-changed",
        synchronize
      );

      window.removeEventListener(
        "habit-logs-changed",
        synchronize
      );

      window.removeEventListener(
        "online",
        synchronize
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );

      if (localStorage.getItem("token") !== token) {
        enqueue(cancelHabitNotifications);
      }
    };
  }, [userId, loading]);

  return null;
}