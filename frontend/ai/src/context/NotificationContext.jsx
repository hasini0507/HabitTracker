import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

import { useAuth } from "./AuthContext";

import {
  getNotifications,
  getUnreadCount,
  markAsRead as markAsReadApi,
  markAsUnread as markAsUnreadApi,
  markAllAsRead as markAllAsReadApi,
  deleteNotification as deleteNotificationApi,
  clearReadNotifications as clearReadApi,
  clearAllNotifications as clearAllApi,
} from "../api/notificationApi";

const NotificationContext = createContext(null);

const REFRESH_INTERVAL = 30000;
const PAGE_SIZE = 20;

const DEFAULT_PAGINATION = {
  page: 1,
  limit: PAGE_SIZE,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

function NotificationSession({
  children,
}) {
  const { user } = useAuth();
  const userId = user?._id || user?.id;

  const [notifications, setNotifications] =
    useState([]);

  const [unreadCount, setUnreadCount] =
    useState(0);

  const [loading, setLoading] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const [actionLoading, setActionLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [filter, setFilter] =
    useState("all");

  const [typeFilter, setTypeFilter] =
    useState("all");

  const [pagination, setPagination] =
    useState(DEFAULT_PAGINATION);

  const requestRef = useRef(null);
  const countRequestRef = useRef(null);
  const actionRef = useRef(false);
  const channelRef = useRef(null);
  const sessionRef = useRef(null);
  const queryRef = useRef({
    filter: "all",
    type: "all",
    page: 1,
  });

  // Convert API errors into readable messages
  function getErrorMessage(err, fallback) {
    return (
      err.response?.data?.message ||
      err.message ||
      fallback
    );
  }

  // Fetch notifications
  const fetchNotifications = useCallback(
    async ({
      page = queryRef.current.page,
      filter: selectedFilter =
        queryRef.current.filter,
      type = queryRef.current.type,
      silent = false,
      duringAction = false,
    } = {}) => {
      if (!userId || !sessionRef.current || (actionRef.current && !duringAction)) return null;

      requestRef.current?.abort();
      countRequestRef.current?.abort();

      const controller =
        new AbortController();

      requestRef.current = controller;

      const session = sessionRef.current;

      queryRef.current = {
        page,
        filter: selectedFilter,
        type,
      };

      setFilter(selectedFilter);
      setTypeFilter(type);

      if (silent) {
        setRefreshing(true);
        setLoading(false);
      } else {
        setLoading(true);
        setRefreshing(false);
      }

      setError("");

      try {
        const data = await getNotifications({
          page,
          limit: PAGE_SIZE,
          filter: selectedFilter,
          type,
          signal: controller.signal,
        });

        if (
          controller.signal.aborted ||
          sessionRef.current !== session
        ) {
          return null;
        }

        setNotifications(
          Array.isArray(data.notifications)
            ? data.notifications
            : []
        );

        if (Number.isSafeInteger(data.unreadCount) && data.unreadCount >= 0) {
          setUnreadCount(data.unreadCount);
        }

        setPagination({
          ...DEFAULT_PAGINATION,
          ...data.pagination,
        });

        return data;
      } catch (err) {
        if (
          controller.signal.aborted ||
          sessionRef.current !== session
        ) {
          return null;
        }

        setError(
          getErrorMessage(
            err,
            "Unable to load notifications."
          )
        );

        return null;
      } finally {
        if (
          requestRef.current === controller &&
          sessionRef.current === session
        ) {
          requestRef.current = null;
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [userId]
  );

  // Fetch only the unread count
  const refreshUnreadCount = useCallback(
    async () => {
      if (!userId) return;

      // The list endpoint already returns
      // the unread count.
      if (requestRef.current || countRequestRef.current || actionRef.current) return;

      const controller =
        new AbortController();

      countRequestRef.current = controller;

      const session = sessionRef.current;

      try {
        const data = await getUnreadCount({
          signal: controller.signal,
        });

        if (
          controller.signal.aborted ||
          sessionRef.current !== session
        ) {
          return;
        }

        if (Number.isSafeInteger(data.unreadCount) && data.unreadCount >= 0) {
          setUnreadCount(data.unreadCount);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error(
            "Unable to refresh unread count:",
            err.message
          );
        }
      } finally {
        if (
          countRequestRef.current === controller
        ) {
          countRequestRef.current = null;
        }
      }
    },
    [userId]
  );

  // Reset notification state when the
  // authenticated account changes
  useEffect(() => {
    requestRef.current?.abort();
    countRequestRef.current?.abort();

    requestRef.current = null;
    countRequestRef.current = null;

    const session = Symbol("notification-session");

    sessionRef.current = session;
    actionRef.current = false;

    queryRef.current = {
      page: 1,
      filter: "all",
      type: "all",
    };

    setNotifications([]);
    setUnreadCount(0);
    setPagination(DEFAULT_PAGINATION);
    setFilter("all");
    setTypeFilter("all");
    setError("");
    setLoading(false);
    setRefreshing(false);
    setActionLoading(false);

    if (userId) {
      void fetchNotifications({
        page: 1,
        filter: "all",
        type: "all",
      });
    }

    return () => {
      requestRef.current?.abort();
      countRequestRef.current?.abort();

      requestRef.current = null;
      countRequestRef.current = null;

      sessionRef.current = null;
    };
  }, [userId, fetchNotifications]);

  // Refresh only while the page is visible and online.
  useEffect(() => {
    if (!userId) return;

    let interval = null;
    let lastAttempt = 0;

    function canRefresh() {
      return document.visibilityState === "visible" &&
        navigator.onLine !== false;
    }

    function refresh() {
      if (!canRefresh() || !sessionRef.current ||
          actionRef.current || requestRef.current ||
          countRequestRef.current) return;

      // Coalesce focus, visibility and reconnect events.
      const now = Date.now();
      if (now - lastAttempt < 1000) return;
      lastAttempt = now;
      void fetchNotifications({ silent: true });
    }

    function stopPolling() {
      if (interval !== null) {
        window.clearInterval(interval);
        interval = null;
      }
    }

    function updatePolling() {
      if (!canRefresh()) {
        stopPolling();
        return;
      }
      if (interval === null) {
        interval = window.setInterval(refresh, REFRESH_INTERVAL);
      }
      refresh();
    }

    updatePolling();
    window.addEventListener("focus", updatePolling);
    window.addEventListener("online", updatePolling);
    window.addEventListener("offline", stopPolling);
    document.addEventListener("visibilitychange", updatePolling);

    return () => {
      stopPolling();
      window.removeEventListener("focus", updatePolling);
      window.removeEventListener("online", updatePolling);
      window.removeEventListener("offline", stopPolling);
      document.removeEventListener("visibilitychange", updatePolling);
    };
  }, [userId, fetchNotifications]);

  // Broadcast only invalidations, never optimistic counts or tokens.
  useEffect(() => {
    if (!userId || typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(`habit-notifications:${userId}`);
    channelRef.current = channel;
    let timer;
    function refresh() {
      if (navigator.onLine === false || document.visibilityState !== "visible") return;
      if (actionRef.current || requestRef.current || countRequestRef.current) {
        timer = window.setTimeout(refresh, 500);
        return;
      }
      void fetchNotifications({ silent: true });
    }
    channel.onmessage = ({ data }) => {
      if (data?.type !== "changed") return;
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, 100);
    };
    return () => {
      window.clearTimeout(timer);
      channelRef.current = null;
      channel.close();
    };
  }, [userId, fetchNotifications]);

  useEffect(() => {
    const originalTitle = document.title;
    document.title = userId && unreadCount > 0
      ? `(${unreadCount > 99 ? "99+" : unreadCount}) AI Habit Tracker`
      : "AI Habit Tracker";
    return () => { document.title = originalTitle; };
  }, [userId, unreadCount]);

  // Change read/unread filter
  const changeFilter = useCallback(
    (newFilter) => {
      if (
        !["all", "read", "unread"].includes(
          newFilter
        )
      ) {
        return;
      }

      return fetchNotifications({
        page: 1,
        filter: newFilter,
      });
    },
    [fetchNotifications]
  );

  // Change notification type filter
  const changeTypeFilter = useCallback(
    (newType) => {
      const allowedTypes = [
        "all",
        "habit_reminder",
        "missed_habit",
        "morning_motivation",
        "achievement",
        "friend_request",
        "challenge",
        "system",
      ];

      if (!allowedTypes.includes(newType)) {
        return;
      }

      return fetchNotifications({
        page: 1,
        type: newType,
      });
    },
    [fetchNotifications]
  );

  // Navigate between notification pages
  const goToPage = useCallback(
    (page) => {
      if (
        !Number.isInteger(page) ||
        page < 1 ||
        page > Math.max(
          1,
          pagination.totalPages
        )
      ) {
        return;
      }

      return fetchNotifications({ page });
    },
    [
      fetchNotifications,
      pagination.totalPages,
    ]
  );

  // Shared mutation handler
  const performAction = useCallback(
    async (action, fallbackMessage, optimisticCount) => {
      if (!userId || !sessionRef.current || actionRef.current) {
        return false;
      }

      const session = sessionRef.current;

      actionRef.current = true;
      requestRef.current?.abort();
      countRequestRef.current?.abort();
      requestRef.current = null;
      countRequestRef.current = null;
      setLoading(false);
      setRefreshing(false);

      setActionLoading(true);
      setError("");

      const previousCount = unreadCount;
      if (optimisticCount !== undefined) {
        setUnreadCount(Math.max(0, optimisticCount));
      }

      try {
        await action();

        if (sessionRef.current !== session) {
          return false;
        }

        try { channelRef.current?.postMessage({ type: "changed" }); } catch { /* Polling remains available. */ }

        const data = await fetchNotifications({
          duringAction: true,
          silent: true,
        });

        // Return to the last valid page if
        // deletion leaves the current page empty.
        if (
          data &&
          sessionRef.current === session
        ) {
          const currentPage =
            data.pagination?.page || 1;

          const totalPages = Math.max(
            1,
            data.pagination?.totalPages || 0
          );

          if (currentPage > totalPages) {
            await fetchNotifications({
              page: totalPages,
              duringAction: true,
              silent: true,
            });
          }
        }

        return sessionRef.current === session;
      } catch (err) {
        if (sessionRef.current === session) {
          setUnreadCount(previousCount);
          await fetchNotifications({ duringAction: true, silent: true });
          if (sessionRef.current !== session) return false;
          setError(
            getErrorMessage(
              err,
              fallbackMessage
            )
          );
        }

        return false;
      } finally {
        if (sessionRef.current === session) {
          actionRef.current = false;
          setActionLoading(false);
        }
      }
    },
    [userId, fetchNotifications, unreadCount]
  );

  // Mark one notification as read
  const markAsRead = useCallback(
    (notificationId) =>
      performAction(
        () => markAsReadApi(notificationId),
        "Unable to mark notification as read.",
        notifications.find(n => n._id === notificationId)?.isRead === false ? unreadCount - 1 : undefined
      ),
    [performAction, notifications, unreadCount]
  );

  // Mark one notification as unread
  const markAsUnread = useCallback(
    (notificationId) =>
      performAction(
        () => markAsUnreadApi(notificationId),
        "Unable to mark notification as unread.",
        notifications.find(n => n._id === notificationId)?.isRead === true ? unreadCount + 1 : undefined
      ),
    [performAction, notifications, unreadCount]
  );

  // Mark all notifications as read
  const markAllAsRead = useCallback(
    () =>
      performAction(
        markAllAsReadApi,
        "Unable to mark all notifications as read.",
        0
      ),
    [performAction]
  );

  // Delete one notification
  const deleteNotification = useCallback(
    (notificationId) =>
      performAction(
        () =>
          deleteNotificationApi(
            notificationId
          ),
        "Unable to delete notification.",
        notifications.find(n => n._id === notificationId)?.isRead === false ? unreadCount - 1 : undefined
      ),
    [performAction, notifications, unreadCount]
  );

  // Clear read notifications
  const clearReadNotifications = useCallback(
    () =>
      performAction(
        clearReadApi,
        "Unable to clear read notifications."
      ),
    [performAction]
  );

  // Clear all notifications
  const clearAllNotifications = useCallback(
    () =>
      performAction(
        clearAllApi,
        "Unable to clear notifications.",
        0
      ),
    [performAction]
  );

  // Manually refresh notifications
  const refreshNotifications = useCallback(
    () =>
      fetchNotifications({
        silent: true,
      }),
    [fetchNotifications]
  );

  const clearError = useCallback(() => {
    setError("");
  }, []);

  const value = {
    // Notification data
    notifications,
    unreadCount,
    pagination,

    // Loading and error states
    loading,
    refreshing,
    actionLoading,
    error,

    // Filters
    filter,
    typeFilter,

    // Fetching and pagination
    fetchNotifications,
    refreshNotifications,
    refreshUnreadCount,
    changeFilter,
    changeTypeFilter,
    goToPage,

    // Notification actions
    markAsRead,
    markAsUnread,
    markAllAsRead,
    deleteNotification,
    clearReadNotifications,
    clearAllNotifications,

    // Utilities
    clearError,
  };

  return (
    <NotificationContext.Provider
      value={value}
    >
      {children}
    </NotificationContext.Provider>
  );
}

// Remount notification state immediately when the account changes.
export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const userId = user?._id || user?.id;
  return (
    <NotificationSession key={userId ? `user:${userId}` : "guest"}>
      {children}
    </NotificationSession>
  );
}

// Custom hook for accessing notifications
export function useNotifications() {
  const context = useContext(
    NotificationContext
  );

  if (!context) {
    throw new Error(
      "useNotifications must be used inside NotificationProvider."
    );
  }

  return context;
}

export default NotificationContext;
