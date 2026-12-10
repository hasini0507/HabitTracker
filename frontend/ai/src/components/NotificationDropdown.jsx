
import {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  Bell,
  BellOff,
  CheckCheck,
  RefreshCw,
  X,
  ArrowRight,
  Loader2,
  AlertCircle,
  Inbox,
} from "lucide-react";

import { useNotifications } from "../context/NotificationContext";

import { getNotifications } from "../api/notificationApi";

import NotificationItem from "./NotificationItem";

const DROPDOWN_LIMIT = 5;
const REFRESH_INTERVAL = 30000;

export default function NotificationDropdown({
  onClose,
}) {
  const navigate = useNavigate();

  const {
    unreadCount,
    markAllAsRead,
    actionLoading,
    error: contextError,
    clearError,
  } = useNotifications();

  const [notifications, setNotifications] =
    useState([]);

  const [filter, setFilter] =
    useState("all");

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const requestRef = useRef(null);

  // Fetch the latest notifications independently
  // of the notification history page.
  const fetchLatest = useCallback(
    async ({ silent = false } = {}) => {
      requestRef.current?.abort();

      const controller =
        new AbortController();

      requestRef.current = controller;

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
          page: 1,
          limit: DROPDOWN_LIMIT,
          filter,
          signal: controller.signal,
        });

        if (controller.signal.aborted) {
          return;
        }

        setNotifications(
          Array.isArray(data.notifications)
            ? data.notifications
            : []
        );
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          err.response?.data?.message ||
            "Unable to load notifications."
        );
      } finally {
        if (
          requestRef.current === controller
        ) {
          requestRef.current = null;

          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [filter]
  );

  // Load notifications when the dropdown
  // opens or its filter changes.
  useEffect(() => {
    void fetchLatest();

    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, [fetchLatest]);

  // Refresh after notification actions.
  // This also covers deleting read notifications,
  // which may not change the unread count.
  const previousActionRef =
    useRef(actionLoading);

  useEffect(() => {
    const actionFinished =
      previousActionRef.current &&
      !actionLoading;

    previousActionRef.current =
      actionLoading;

    if (actionFinished) {
      void fetchLatest({ silent: true });
    }
  }, [actionLoading, fetchLatest]);

  // Refresh while the dropdown is open.
  useEffect(() => {
    function refresh() {
      if (
        document.visibilityState !== "visible" ||
        requestRef.current ||
        actionLoading
      ) {
        return;
      }

      void fetchLatest({ silent: true });
    }

    const interval = window.setInterval(
      refresh,
      REFRESH_INTERVAL
    );

    window.addEventListener(
      "focus",
      refresh
    );

    document.addEventListener(
      "visibilitychange",
      refresh
    );

    return () => {
      window.clearInterval(interval);

      window.removeEventListener(
        "focus",
        refresh
      );

      document.removeEventListener(
        "visibilitychange",
        refresh
      );
    };
  }, [fetchLatest, actionLoading]);

  // Close when Escape is pressed.
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose?.();
      }
    }

    document.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [onClose]);

  // Mark every notification as read.
  async function handleMarkAllRead() {
    if (
      actionLoading ||
      unreadCount === 0
    ) {
      return;
    }

    await markAllAsRead();
  }

  // Open the full notification history.
  function handleViewAll() {
    onClose?.();

    navigate("/notifications");
  }

  function handleFilterChange(newFilter) {
    clearError();
    setFilter(newFilter);
  }

  const displayedError =
    error || contextError;

return (
  <section
    aria-label="Notification panel"
    className="
      bg-white dark:bg-[#1c1917]
      border border-gray-500/20
      w-full sm:w-[390px]
      min-w-0 max-w-[calc(100vw-16px)]
      rounded-2xl
      shadow-2xl
      overflow-hidden
    "
  >
      {/* Header */}
      <div
        className="
          flex items-center gap-2
          p-2 sm:p-4
          border-b border-gray-500/10
        "
      >
        <div
          className="
            w-10 h-10 rounded-xl
            bg-orange-500/10
            text-orange-500
            flex items-center
            justify-center shrink-0
          "
        >
          <Bell size={21} />
        </div>

        <div className="flex-1 min-w-0">
          <h2 className="text-base font-bold">
            Notifications
          </h2>

          <p className="text-xs text-muted mt-0.5">
            {unreadCount > 0
              ? `${unreadCount} unread notification${
                  unreadCount === 1 ? "" : "s"
                }`
              : "You're all caught up"}
          </p>
        </div>

        {/* Refresh button */}
        <button
          type="button"
          onClick={() =>
            fetchLatest({ silent: true })
          }
          disabled={
            loading ||
            refreshing ||
            actionLoading
          }
          title="Refresh notifications"
          aria-label="Refresh notifications"
          className="
            w-[44px] h-[44px] shrink-0 flex items-center justify-center rounded-lg
            text-muted
            hover:text-orange-500
            hover:bg-orange-500/10
            transition-colors
            disabled:opacity-50
          "
        >
          <RefreshCw
            size={17}
            className={
              refreshing
                ? "animate-spin"
                : ""
            }
          />
        </button>

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          title="Close notifications"
          aria-label="Close notifications"
          className="
            w-[44px] h-[44px] shrink-0 flex items-center justify-center rounded-lg
            text-muted
            hover:text-orange-500
            hover:bg-orange-500/10
            transition-colors
          "
        >
          <X size={19} />
        </button>
      </div>

      {/* Filters and actions */}
      <div
        className="
          flex items-center
          justify-between flex-wrap
          gap-2 px-2 sm:px-4 py-2
          border-b border-gray-500/10
        "
      >
        <div
          className="
            flex items-center gap-1
            p-1 rounded-lg
            bg-gray-500/10
          "
        >
          <button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() =>
              handleFilterChange("all")
            }
            className={`
              px-3 min-h-[44px] py-1.5 rounded-md
              text-xs font-medium
              transition-colors
              ${
                filter === "all"
                  ? "bg-orange-500 text-white"
                  : "text-muted hover:text-orange-500"
              }
            `}
          >
            All
          </button>

          <button
            type="button"
            aria-pressed={filter === "unread"}
            onClick={() =>
              handleFilterChange("unread")
            }
            className={`
              px-3 min-h-[44px] py-1.5 rounded-md
              text-xs font-medium
              transition-colors
              ${
                filter === "unread"
                  ? "bg-orange-500 text-white"
                  : "text-muted hover:text-orange-500"
              }
            `}
          >
            Unread
          </button>
        </div>

        {/* Mark all as read */}
        <button
          type="button"
          onClick={handleMarkAllRead}
          disabled={
            actionLoading ||
            unreadCount === 0
          }
          className="
            inline-flex items-center gap-1.5
            text-xs font-medium
            text-orange-500
            hover:text-orange-400
            transition-colors
            disabled:opacity-40
            disabled:cursor-not-allowed
          "
        >
          {actionLoading ? (
            <Loader2
              size={14}
              className="animate-spin"
            />
          ) : (
            <CheckCheck size={15} />
          )}

          Mark all as read
        </button>
      </div>

      {/* Error state */}
      {displayedError && (
        <div
          role="alert"
          className="
            mx-3 mt-3 p-3 rounded-xl
            border border-red-500/20
            bg-red-500/10
          "
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              size={16}
              className="text-red-400 shrink-0"
            />

            <p className="flex-1 text-xs text-red-400">
              {displayedError}
            </p>

            <button
              type="button"
              aria-label="Dismiss error"
              onClick={() => {
                setError("");
                clearError();
              }}
              className="text-red-400"
            >
              <X size={14} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              clearError();
              void fetchLatest();
            }}
            disabled={loading || actionLoading}
            className="
              mt-2 text-xs font-semibold
              text-red-400 underline
              disabled:opacity-50
            "
          >
            Try again
          </button>
        </div>
      )}

      {/* Scrollable notification list */}
      <div
        aria-busy={loading || refreshing}
        className="
          max-h-[min(420px,45dvh)]
          min-h-[160px]
          overflow-y-auto
          overscroll-contain
          p-3 space-y-2
        "
      >
        {/* Loading state */}
        {loading && (
          <div
            role="status"
            className="
              flex flex-col items-center
              justify-center py-12 gap-3
            "
          >
            <Loader2
              size={28}
              className="
                text-orange-500
                animate-spin
              "
            />

            <p className="text-sm text-muted">
              Loading notifications...
            </p>
          </div>
        )}

        {/* Empty state */}
        {!loading &&
          !error &&
          notifications.length === 0 && (
            <div
              className="
                flex flex-col items-center
                justify-center
                text-center py-10 px-4
              "
            >
              <div
                className="
                  w-16 h-16 rounded-2xl
                  bg-orange-500/10
                  text-orange-500
                  flex items-center
                  justify-center mb-4
                "
              >
                {filter === "unread" ? (
                  <BellOff size={29} />
                ) : (
                  <Inbox size={29} />
                )}
              </div>

              <h3 className="text-sm font-semibold">
                {filter === "unread"
                  ? "You're all caught up!"
                  : "No notifications yet"}
              </h3>

              <p
                className="
                  text-xs text-muted
                  mt-2 max-w-[240px]
                  leading-relaxed
                "
              >
                {filter === "unread"
                  ? "You have no unread notifications."
                  : "Habit reminders, achievements and other updates will appear here."}
              </p>
            </div>
          )}

        {/* Notification items */}
        {!loading &&
          notifications.map(
            (notification) => (
              <NotificationItem
                key={notification._id}
                notification={notification}
                compact={true}
                onNavigate={onClose}
              />
            )
          )}
      </div>

      {/* Footer */}
      <div
        className="
          p-3
          border-t border-gray-500/10
        "
      >
        <button
          type="button"
          onClick={handleViewAll}
          className="
            w-full flex items-center
            justify-center gap-2
            px-4 py-2.5 rounded-xl
            bg-orange-500/10
            text-orange-500
            text-sm font-semibold
            hover:bg-orange-500/20
            transition-colors
          "
        >
          View all notifications

          <ArrowRight size={16} />
        </button>
      </div>
    </section>
  );
}
