
import { useState, useEffect } from "react";

import {
  Bell,
  BellRing,
  BellOff,
  Mail,
  MailOpen,
  CheckCheck,
  Trash2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  Inbox,
  Filter,
  X,
} from "lucide-react";

import {
  useNotifications,
} from "../context/NotificationContext";

import NotificationItem from "../components/NotificationItem";

const FILTERS = [
  {
    value: "all",
    label: "All",
    icon: Bell,
  },
  {
    value: "unread",
    label: "Unread",
    icon: Mail,
  },
  {
    value: "read",
    label: "Read",
    icon: MailOpen,
  },
];

const NOTIFICATION_TYPES = [
  { value: "all", label: "All types" },
  {
    value: "habit_reminder",
    label: "Habit Reminders",
  },
  {
    value: "missed_habit",
    label: "Missed Habits",
  },
  {
    value: "morning_motivation",
    label: "Morning Motivation",
  },
  {
    value: "achievement",
    label: "Achievements",
  },
  {
    value: "friend_request",
    label: "Friend Requests",
  },
  {
    value: "challenge",
    label: "Challenges",
  },
  {
    value: "system",
    label: "System Notifications",
  },
];

// Reusable statistics card
function StatCard({
  icon: Icon,
  label,
  value,
  color,
  background,
}) {
  return (
    <div className="card min-w-0 p-3 sm:p-5">
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={`
            w-9 h-9 sm:w-11 sm:h-11 rounded-xl
            flex items-center justify-center
            shrink-0
            ${background}
            ${color}
          `}
        >
          <Icon size={22} />
        </div>

        <div className="min-w-0">
          <p className="text-xs text-muted">
            {label}
          </p>

          <p
            className={`
              text-xl sm:text-2xl
              font-bold mt-1
              ${color}
            `}
          >
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function Notifications() {
  const {
    notifications,
    unreadCount,
    pagination,
    loading,
    refreshing,
    actionLoading,
    error,
    filter,
    typeFilter,
    fetchNotifications,
    refreshNotifications,
    changeFilter,
    changeTypeFilter,
    goToPage,
    markAllAsRead,
    clearReadNotifications,
    clearAllNotifications,
    clearError,
  } = useNotifications();

  const [confirmAction, setConfirmAction] =
    useState(null);

  const [successMessage, setSuccessMessage] =
    useState("");

  const disabled = loading || actionLoading;

  const isUnfiltered =
    filter === "all" &&
    typeFilter === "all";

  // Pagination total represents matching
  // notifications, not always the global total.
  const totalCount = isUnfiltered
    ? pagination.total
    : null;

  const readCount =
    totalCount !== null
      ? Math.max(0, totalCount - unreadCount)
      : null;

  // Automatically dismiss success messages
  useEffect(() => {
    if (!successMessage) return;

    const timeout = window.setTimeout(() => {
      setSuccessMessage("");
    }, 4000);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [successMessage]);

  // Close confirmation when Escape is pressed
  useEffect(() => {
    if (!confirmAction) return;

    function handleKeyDown(event) {
      if (
        event.key === "Escape" &&
        !actionLoading
      ) {
        setConfirmAction(null);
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
  }, [confirmAction, actionLoading]);

  // Mark all notifications as read
  async function handleMarkAllRead() {
    if (disabled || unreadCount === 0) {
      return;
    }

    setSuccessMessage("");

    const success = await markAllAsRead();

    if (success) {
      setSuccessMessage(
        "All notifications marked as read."
      );
    }
  }

  // Execute confirmed bulk deletion
  async function handleConfirmAction() {
    if (!confirmAction || actionLoading) {
      return;
    }

    setSuccessMessage("");

    let success = false;

    if (confirmAction === "clear-read") {
      success = await clearReadNotifications();

      if (success) {
        setSuccessMessage(
          "Read notifications cleared."
        );
      }
    }

    if (confirmAction === "clear-all") {
      success = await clearAllNotifications();

      if (success) {
        setSuccessMessage(
          "All notifications cleared."
        );
      }
    }

    if (success) {
      setConfirmAction(null);
    }
  }

  // Reset both filters in a single request
  async function handleResetFilters() {
    if (disabled) return;

    clearError();

    // Update the context's filter states.
    // The second request cancels the first.
    changeFilter("all");

    await changeTypeFilter("all");
  }

  function getEmptyTitle() {
    if (typeFilter !== "all") {
      return "No matching notifications";
    }

    if (filter === "unread") {
      return "You're all caught up!";
    }

    if (filter === "read") {
      return "No read notifications";
    }

    return "No notifications yet";
  }

  function getEmptyMessage() {
    if (typeFilter !== "all") {
      return "Try selecting another notification type or resetting your filters.";
    }

    if (filter === "unread") {
      return "You have no unread notifications.";
    }

    if (filter === "read") {
      return "Notifications you mark as read will appear here.";
    }

    return "Your habit reminders, achievements, daily motivation and other updates will appear here.";
  }

  return (
    <div className="w-full min-w-0 max-w-full space-y-4 md:space-y-6">
      {/* Page header */}
      <div
        className="
          flex min-w-0 flex-col sm:flex-row
          sm:items-center
          sm:justify-between gap-4
        "
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="
              w-10 h-10 sm:w-12 sm:h-12 rounded-xl
              bg-orange-500/10
              text-orange-500
              flex items-center
              justify-center shrink-0
            "
          >
            <BellRing size={25} />
          </div>

          <div>
            <h1
              className="
                text-2xl sm:text-3xl
                font-bold
              "
            >
              Notifications
            </h1>

            <p className="text-sm text-muted mt-1">
              Stay updated with your habit journey.
            </p>
          </div>
        </div>

        {/* Refresh button */}
        <button
          type="button"
          onClick={refreshNotifications}
          disabled={disabled || refreshing}
          className="
            inline-flex w-full sm:w-auto min-h-[44px] items-center
            justify-center gap-2
            px-4 py-2.5 rounded-xl
            border border-orange-500/20
            text-orange-500 text-sm
            font-medium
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

          {refreshing
            ? "Refreshing..."
            : "Refresh"}
        </button>
      </div>

      {/* Statistics */}
      <div
        className="
          grid grid-cols-1
          sm:grid-cols-3 gap-3
        "
      >
        <StatCard
          icon={Bell}
          label="Total notifications"
          value={
            loading || totalCount === null
              ? "—"
              : totalCount
          }
          color="text-orange-500"
          background="bg-orange-500/10"
        />

        <StatCard
          icon={Mail}
          label="Unread notifications"
          value={unreadCount}
          color="text-blue-400"
          background="bg-blue-500/10"
        />

        <StatCard
          icon={MailOpen}
          label="Read notifications"
          value={
            loading || readCount === null
              ? "—"
              : readCount
          }
          color="text-green-500"
          background="bg-green-500/10"
        />
      </div>

      {!isUnfiltered && (
        <p className="text-xs text-muted">
          Select All and All types to view
          overall notification statistics.
        </p>
      )}

      {/* Success message */}
      {successMessage && (
        <div
          role="status"
          className="
            flex min-w-0 items-center gap-3
            p-4 rounded-xl
            border border-green-500/20
            bg-green-500/10
            text-green-500
          "
        >
          <CheckCheck
            size={20}
            className="shrink-0"
          />

          <p className="flex-1 text-sm">
            {successMessage}
          </p>

          <button
            type="button"
            aria-label="Dismiss success message"
            onClick={() =>
              setSuccessMessage("")
            }
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div
          role="alert"
          className="
            p-4 rounded-xl
            border border-red-500/20
            bg-red-500/10
          "
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              size={20}
              className="text-red-400 shrink-0"
            />

            <p className="flex-1 text-sm text-red-400">
              {error}
            </p>

            <button
              type="button"
              onClick={clearError}
              aria-label="Dismiss error"
              className="text-red-400"
            >
              <X size={17} />
            </button>
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              fetchNotifications()
            }
            className="
              mt-3 text-sm
              font-medium text-red-400
              underline
              disabled:opacity-50
            "
          >
            Try again
          </button>
        </div>
      )}

      {/* Filters and bulk actions */}
      <div className="card min-w-0 p-3 sm:p-5 space-y-4">
        <div
          className="
            flex flex-col lg:flex-row
            lg:items-center
            lg:justify-between gap-4
          "
        >
          {/* Read/unread filters */}
          <div
            className="
              flex flex-wrap items-center
              gap-1 p-1 rounded-xl
              bg-gray-500/10
              self-start
            "
          >
            {FILTERS.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.value}
                  type="button"
                  disabled={actionLoading}
                  aria-pressed={
                    filter === item.value
                  }
                  onClick={() =>
                    changeFilter(item.value)
                  }
                  className={`
                    inline-flex items-center
                    justify-center gap-2
                    px-2 sm:px-4 py-2 min-h-[44px]
                    rounded-lg text-sm
                    font-medium
                    transition-colors
                    disabled:opacity-50
                    ${
                      filter === item.value
                        ? "bg-orange-500 text-white"
                        : "text-muted hover:text-orange-500"
                    }
                  `}
                >
                  <Icon size={15} />

                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Notification type filter */}
          <div
            className="
              flex w-full lg:w-auto min-w-0 items-center gap-2
            "
          >
            <Filter
              size={17}
              className="text-muted shrink-0"
            />

            <select
              value={typeFilter}
              disabled={actionLoading}
              onChange={(event) =>
                changeTypeFilter(
                  event.target.value
                )
              }
              aria-label="Notification type"
              className="
                input
                min-w-0 flex-1 w-full lg:w-auto
                text-sm
              "
            >
              {NOTIFICATION_TYPES.map(
                (item) => (
                  <option
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </option>
                )
              )}
            </select>
          </div>
        </div>

        <div className="border-t border-gray-500/10" />

        {/* Bulk actions */}
        <div
          className="
            flex min-w-0 items-center
            flex-wrap gap-2
          "
        >
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={
              disabled || unreadCount === 0
            }
            className="
              inline-flex items-center gap-2
              px-3 py-2 min-h-[44px] rounded-lg
              text-xs sm:text-sm
              font-medium text-orange-500
              bg-orange-500/10
              hover:bg-orange-500/20
              transition-colors
              disabled:opacity-40
              disabled:cursor-not-allowed
            "
          >
            <CheckCheck size={16} />

            Mark all as read
          </button>

          <button
            type="button"
            onClick={() =>
              setConfirmAction("clear-read")
            }
            disabled={
              disabled || readCount === 0
            }
            className="
              inline-flex items-center gap-2
              px-3 py-2 min-h-[44px] rounded-lg
              text-xs sm:text-sm
              text-muted
              hover:text-red-400
              hover:bg-red-500/10
              transition-colors
              disabled:opacity-40
              disabled:cursor-not-allowed
            "
          >
            <Trash2 size={16} />

            Clear read
          </button>

          <button
            type="button"
            onClick={() =>
              setConfirmAction("clear-all")
            }
            disabled={
              disabled || totalCount === 0
            }
            className="
              inline-flex items-center gap-2
              px-3 py-2 min-h-[44px] rounded-lg
              text-xs sm:text-sm
              text-red-400
              hover:bg-red-500/10
              transition-colors
              disabled:opacity-40
              disabled:cursor-not-allowed
            "
          >
            <Trash2 size={16} />

            Clear all
          </button>

          {!isUnfiltered && (
            <button
              type="button"
              onClick={handleResetFilters}
              disabled={disabled}
              className="
                text-xs text-orange-500
                hover:underline
                disabled:opacity-50
              "
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Inline bulk-delete confirmation */}
        {confirmAction && (
          <div
            role="alert"
            className="
              p-4 rounded-xl
              border border-red-500/20
              bg-red-500/5
            "
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                size={22}
                className="text-red-400 shrink-0"
              />

              <div className="flex-1 min-w-0 break-words">
                <h3 className="font-semibold text-red-400">
                  {confirmAction === "clear-all"
                    ? "Delete all notifications?"
                    : "Delete all read notifications?"}
                </h3>

                <p className="text-sm text-muted mt-2">
                  {confirmAction === "clear-all"
                    ? "This will permanently delete every notification in your account, including unread notifications."
                    : "This will permanently delete all read notifications in your account. Unread notifications will remain."}
                </p>

                <p className="text-xs text-muted mt-2">
                  This applies to your entire
                  notification history, regardless
                  of the selected filters.
                </p>

                <div className="flex flex-wrap gap-2 mt-4">
                  <button
                    type="button"
                    onClick={handleConfirmAction}
                    disabled={actionLoading}
                    className="
                      inline-flex items-center
                      gap-2 px-4 py-2
                      rounded-lg bg-red-600
                      text-white text-sm
                      font-medium
                      hover:bg-red-700
                      disabled:opacity-50
                    "
                  >
                    {actionLoading ? (
                      <Loader2
                        size={16}
                        className="animate-spin"
                      />
                    ) : (
                      <Trash2 size={16} />
                    )}

                    {actionLoading
                      ? "Deleting..."
                      : "Confirm delete"}
                  </button>

                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() =>
                      setConfirmAction(null)
                    }
                    className="
                      px-4 py-2 rounded-lg
                      text-sm text-muted
                      hover:bg-gray-500/10
                      disabled:opacity-50
                    "
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Notification history */}
      <div className="card min-w-0 p-3 sm:p-6">
        <div
          className="
            flex items-center
            justify-between gap-3 mb-5
          "
        >
          <div>
            <h2 className="text-lg font-semibold">
              Notification History
            </h2>

            <p className="text-xs text-muted mt-1">
              {loading
                ? "Loading..."
                : `${pagination.total} matching notification${
                    pagination.total === 1
                      ? ""
                      : "s"
                  }`}
            </p>
          </div>

          {refreshing && (
            <Loader2
              size={18}
              className="
                text-orange-500
                animate-spin
              "
            />
          )}
        </div>

        {/* Loading state */}
        {loading && (
          <div
            role="status"
            className="
              flex flex-col items-center
              justify-center py-20 gap-4
            "
          >
            <Loader2
              size={34}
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
                justify-center text-center
                py-16 px-4
              "
            >
              <div
                className="
                  w-20 h-20 rounded-2xl
                  bg-orange-500/10
                  text-orange-500
                  flex items-center
                  justify-center mb-5
                "
              >
                {filter === "unread" ? (
                  <BellOff size={36} />
                ) : (
                  <Inbox size={36} />
                )}
              </div>

              <h3 className="text-lg font-semibold">
                {getEmptyTitle()}
              </h3>

              <p
                className="
                  text-sm text-muted
                  max-w-sm mt-2
                  leading-relaxed
                "
              >
                {getEmptyMessage()}
              </p>

              {!isUnfiltered && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  disabled={disabled}
                  className="
                    mt-5 px-4 py-2
                    rounded-xl
                    bg-orange-500/10
                    text-orange-500
                    text-sm font-medium
                    hover:bg-orange-500/20
                    disabled:opacity-50
                  "
                >
                  Show all notifications
                </button>
              )}
            </div>
          )}

        {/* Notification list */}
        {!loading && (
          <div
            aria-busy={refreshing}
            className="w-full min-w-0 space-y-3"
          >
            {notifications.map(
              (notification) => (
                <NotificationItem
                  key={notification._id}
                  notification={notification}
                />
              )
            )}
          </div>
        )}

        {/* Pagination */}
        {!loading &&
          pagination.totalPages > 1 && (
            <div
              className="
                flex min-w-0 flex-col sm:flex-row
                sm:items-center
                sm:justify-between
                gap-4 mt-6 pt-5
                border-t border-gray-500/10
              "
            >
              <p className="text-sm text-muted">
                Showing{" "}
                {(pagination.page - 1) *
                  pagination.limit +
                  1}
                {" – "}
                {Math.min(
                  pagination.page *
                    pagination.limit,
                  pagination.total
                )}
                {" of "}
                {pagination.total}
              </p>

              <div
                className="
                  flex items-center
                  flex-wrap justify-between sm:justify-end
                  gap-3
                "
              >
                <button
                  type="button"
                  onClick={() =>
                    goToPage(
                      pagination.page - 1
                    )
                  }
                  disabled={
                    !pagination.hasPreviousPage ||
                    disabled
                  }
                  className="
                    inline-flex items-center
                    gap-1 px-2 sm:px-3 py-2 min-h-[44px]
                    rounded-lg
                    border border-gray-500/20
                    text-sm text-muted
                    hover:text-orange-500
                    hover:border-orange-500/30
                    disabled:opacity-40
                    disabled:cursor-not-allowed
                  "
                >
                  <ChevronLeft size={16} />

                  Previous
                </button>

                <span
                  className="
                    text-xs sm:text-sm
                    font-medium text-muted
                  "
                >
                  {pagination.page}
                  {" / "}
                  {pagination.totalPages}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    goToPage(
                      pagination.page + 1
                    )
                  }
                  disabled={
                    !pagination.hasNextPage ||
                    disabled
                  }
                  className="
                    inline-flex items-center
                    gap-1 px-2 sm:px-3 py-2 min-h-[44px]
                    rounded-lg
                    border border-gray-500/20
                    text-sm text-muted
                    hover:text-orange-500
                    hover:border-orange-500/30
                    disabled:opacity-40
                    disabled:cursor-not-allowed
                  "
                >
                  Next

                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
      </div>
    </div>
  );
}
