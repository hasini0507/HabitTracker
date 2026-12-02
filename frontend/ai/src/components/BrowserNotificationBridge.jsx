import { useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { getNotifications } from "../api/notificationApi";
import { getBrowserNotificationPermission, showBrowserNotification } from "../utils/browserNotifications.js";

export default function BrowserNotificationBridge() {
  const { user } = useAuth();
  const userId = user?._id || user?.id;

  useEffect(() => {
    if (!userId) return;
    let stopped = false;
    let running = false;
    const controller = new AbortController();
    const startedAt = Date.now();
    const seen = new Set();

    async function check() {
      if (stopped || running || !navigator.onLine ||
          getBrowserNotificationPermission() !== "granted") return;
      running = true;
      try {
        const data = await getNotifications({
          page: 1, limit: 100, filter: "unread",
          type: "habit_reminder", signal: controller.signal,
        });
        for (const item of data.notifications || []) {
          if (stopped) break;
          const created = Date.parse(item.createdAt);
          if (!item._id || item.metadata?.browser !== true ||
              !Number.isFinite(created) || created < startedAt ||
              Date.now() - created > 30 * 60 * 1000) continue;
          const key = `habit-browser:${userId}:${item._id}`;
          const deliver = () => {
            if (stopped || seen.has(key)) return;
            try { if (localStorage.getItem(key)) return; } catch {}
            if (showBrowserNotification({
              id: item._id, title: item.title,
              message: item.message, actionUrl: item.actionUrl,
            })) {
              seen.add(key);
              try { localStorage.setItem(key, String(Date.now())); } catch {}
            }
          };
          if (navigator.locks?.request) {
            await navigator.locks.request(key, deliver);
          } else {
            deliver();
          }
        }
      } catch (error) {
        if (!stopped) console.warn("Browser reminder check failed:", error.message);
      } finally {
        running = false;
      }
    }

    // Remove old deduplication markers for this account.
    try {
      const prefix = `habit-browser:${userId}:`;
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key?.startsWith(prefix) &&
            Date.now() - Number(localStorage.getItem(key)) > 86400000) {
          localStorage.removeItem(key);
        }
      }
    } catch {}

    const timer = window.setInterval(check, 30000);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    void check();
    return () => {
      stopped = true;
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
    };
  }, [userId]);

  return null;
}
