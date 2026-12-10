
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  Bell,
  BellRing,
  Clock,
  Sun,
  Trophy,
  Users,
  Target,
  Settings,
  Check,
  Mail,
  MailOpen,
  Trash2,
  ArrowUpRight,
  AlertCircle,
} from "lucide-react";

import {
  useNotifications,
} from "../context/NotificationContext";

const NOTIFICATION_TYPES = {
  habit_reminder: {
    icon: BellRing,
    label: "Habit Reminder",
    color: "text-orange-500",
    background: "bg-orange-500/10",
  },

  missed_habit: {
    icon: Clock,
    label: "Missed Habit",
    color: "text-red-400",
    background: "bg-red-500/10",
  },

  morning_motivation: {
    icon: Sun,
    label: "Morning Motivation",
    color: "text-yellow-500",
    background: "bg-yellow-500/10",
  },

  achievement: {
    icon: Trophy,
    label: "Achievement",
    color: "text-amber-500",
    background: "bg-amber-500/10",
  },

  friend_request: {
    icon: Users,
    label: "Friend Request",
    color: "text-blue-400",
    background: "bg-blue-500/10",
  },

  challenge: {
    icon: Target,
    label: "Challenge",
    color: "text-purple-400",
    background: "bg-purple-500/10",
  },

  system: {
    icon: Settings,
    label: "System",
    color: "text-gray-400",
    background: "bg-gray-500/10",
  },
};

// Convert notification date into relative time
function formatRelativeTime(date) {
  if (!date) return "";

  const timestamp = new Date(date).getTime();

  if (Number.isNaN(timestamp)) {
    return "";
  }

  const seconds = Math.max(
    0,
    Math.floor(
      (Date.now() - timestamp) / 1000
    )
  );

  if (seconds < 60) {
    return "Just now";
  }

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) {
    return `${minutes} minute${
      minutes === 1 ? "" : "s"
    } ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} hour${
      hours === 1 ? "" : "s"
    } ago`;
  }

  const days = Math.floor(hours / 24);

  if (days === 1) {
    return "1 day ago";
  }

  if (days < 7) {
    return `${days} days ago`;
  }

  return new Date(date).toLocaleDateString(
    undefined,
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
}

// Validate internal navigation paths
function isValidActionUrl(url) {
  return (
    typeof url === "string" &&
    /^\/(?![\/\\])[^\\\s]*$/.test(url)
  );
}

export default function NotificationItem({
  notification,
  compact = false,
  onNavigate,
}) {
  const navigate = useNavigate();

  const {
    markAsRead,
    markAsUnread,
    deleteNotification,
    actionLoading,
  } = useNotifications();

  const [confirmDelete, setConfirmDelete] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  if (!notification) {
    return null;
  }

  const {
    _id,
    type,
    title,
    message,
    isRead,
    createdAt,
    priority,
    actionUrl,
    metadata,
  } = notification;

  const config =
    NOTIFICATION_TYPES[type] ||
    NOTIFICATION_TYPES.system;

  const Icon = config.icon || Bell;

  const disabled = busy || actionLoading;

  const canNavigate =
    isValidActionUrl(actionUrl);

  const habitIcon =
    typeof metadata?.habitIcon === "string"
      ? metadata.habitIcon
      : "";

  const habitName =
    typeof metadata?.habitName === "string"
      ? metadata.habitName
      : "";

  // Mark notification as read or unread
  async function handleToggleRead(event) {
    event.stopPropagation();

    if (disabled) return;

    setBusy(true);

    try {
      if (isRead) {
        await markAsUnread(_id);
      } else {
        await markAsRead(_id);
      }
    } finally {
      setBusy(false);
    }
  }

  // Open related page
  async function handleOpen(event) {
    event.stopPropagation();

    if (disabled || !canNavigate) {
      return;
    }

    setBusy(true);

    try {
      if (!isRead) {
        const success = await markAsRead(_id);

        if (!success) return;
      }

      onNavigate?.();

      navigate(actionUrl);
    } finally {
      setBusy(false);
    }
  }

  // Delete notification
  async function handleDelete(event) {
    event.stopPropagation();

    if (disabled) return;

    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setBusy(true);

    try {
      const success =
        await deleteNotification(_id);

      if (success) {
        setConfirmDelete(false);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      aria-label={
        `${isRead ? "Read" : "Unread"} notification: ${
          title || config.label
        }`
      }
      className={`
        relative w-full min-w-0 rounded-xl border
        transition-all duration-200
        ${
          compact
            ? "p-2.5 sm:p-3"
            : "p-3 sm:p-5"
        }
        ${
          isRead
            ? `
              border-gray-500/10
              bg-gray-500/5
            `
            : `
              border-orange-500/20
              bg-orange-500/5
            `
        }
      `}
    >
      <div className="flex items-start gap-2 sm:gap-3">
        {/* Notification icon */}
        <div
          className={`
            shrink-0 rounded-xl
            flex items-center justify-center
            ${config.background}
            ${config.color}
            ${
              compact
                ? "w-8 h-8 sm:w-10 sm:h-10"
                : "w-9 h-9 sm:w-12 sm:h-12"
            }
          `}
        >
          {habitIcon &&
          [
            "habit_reminder",
            "missed_habit",
          ].includes(type) ? (
            <span
              className="text-xl"
              aria-hidden="true"
            >
              {habitIcon}
            </span>
          ) : (
            <Icon
              size={compact ? 19 : 23}
              aria-hidden="true"
            />
          )}
        </div>

        {/* Notification content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start gap-2">
            <h3
              className={`
                flex-1 min-w-0 break-words [overflow-wrap:anywhere]
                ${
                  compact
                    ? "text-sm"
                    : "text-sm sm:text-base"
                }
                ${
                  isRead
                    ? "font-medium text-soft"
                    : "font-semibold"
                }
              `}
            >
              {title || config.label}
            </h3>

            {/* Unread indicator */}
            {!isRead && (
              <span
                className="
                  mt-1.5 shrink-0
                  w-2 h-2 rounded-full
                  bg-orange-500
                "
                title="Unread notification"
                aria-label="Unread"
              />
            )}
          </div>

          {/* Notification message */}
          <p
            className={`
              mt-1 text-muted
              leading-relaxed break-words [overflow-wrap:anywhere]
              whitespace-pre-wrap
              ${
                compact
                  ? "text-xs"
                  : "text-sm"
              }
            `}
          >
            {message}
          </p>

          {/* Habit name */}
          {habitName && (
            <p
              className="
                mt-2 text-xs
                font-medium text-orange-500
                break-words
              "
            >
              {habitName}
            </p>
          )}

          {/* Notification metadata */}
          <div
            className="
              flex items-center flex-wrap
              gap-2 mt-2
              text-[11px] text-muted
            "
          >
            <Clock
              size={12}
              aria-hidden="true"
            />

            <time
              dateTime={createdAt}
              title={
                createdAt
                  ? new Date(
                      createdAt
                    ).toLocaleString()
                  : ""
              }
            >
              {formatRelativeTime(createdAt)}
            </time>

            {!compact && (
              <>
                <span>·</span>

                <span>
                  {config.label}
                </span>
              </>
            )}

            {/* High priority indicator */}
            {priority === "high" && (
              <span
                className="
                  inline-flex items-center
                  gap-1 px-2 py-0.5
                  rounded-full
                  bg-red-500/10
                  text-red-400
                "
              >
                <AlertCircle size={11} />

                High priority
              </span>
            )}
          </div>

          {/* Notification actions */}
          {!confirmDelete && (
            <div
              className="
                flex items-center flex-wrap
                gap-2 mt-3
              "
            >
              {/* Open related page */}
              {canNavigate && (
                <button
                  type="button"
                  onClick={handleOpen}
                  disabled={disabled}
                  className="
                    inline-flex items-center
                    justify-center gap-1.5 px-2 py-1.5 min-h-[44px] min-w-[44px]
                    rounded-lg
                    text-xs font-medium
                    text-orange-500
                    bg-orange-500/10
                    hover:bg-orange-500/20
                    transition-colors
                    disabled:opacity-50
                    disabled:cursor-not-allowed
                  "
                >
                  {[
                    "habit_reminder",
                    "missed_habit",
                  ].includes(type)
                    ? "View habits"
                    : "View details"}

                  <ArrowUpRight size={13} />
                </button>
              )}

              {/* Mark as read/unread */}
              <button
                type="button"
                onClick={handleToggleRead}
                disabled={disabled}
                title={
                  isRead
                    ? "Mark as unread"
                    : "Mark as read"
                }
                aria-label={
                  isRead
                    ? "Mark as unread"
                    : "Mark as read"
                }
                className="
                  inline-flex items-center
                  justify-center gap-1.5 px-2 py-1.5 min-h-[44px] min-w-[44px]
                  rounded-lg
                  text-xs text-muted
                  hover:text-orange-500
                  hover:bg-orange-500/10
                  transition-colors
                  disabled:opacity-50
                  disabled:cursor-not-allowed
                "
              >
                {isRead ? (
                  <Mail size={14} />
                ) : (
                  <MailOpen size={14} />
                )}

                {!compact &&
                  (isRead
                    ? "Mark unread"
                    : "Mark read")}
              </button>

              {/* Delete notification */}
              <button
                type="button"
                onClick={handleDelete}
                disabled={disabled}
                title="Delete notification"
                aria-label="Delete notification"
                className="
                  inline-flex items-center
                  justify-center gap-1.5 px-2 py-1.5 min-h-[44px] min-w-[44px]
                  rounded-lg
                  text-xs text-muted
                  hover:text-red-400
                  hover:bg-red-500/10
                  transition-colors
                  disabled:opacity-50
                  disabled:cursor-not-allowed
                "
              >
                <Trash2 size={14} />

                {!compact && "Delete"}
              </button>

              {/* Read status */}
              {isRead && !compact && (
                <span
                  className="
                    sm:ml-auto inline-flex
                    items-center gap-1
                    text-xs text-muted
                  "
                >
                  <Check size={13} />

                  Read
                </span>
              )}
            </div>
          )}

          {/* Delete confirmation */}
          {confirmDelete && (
            <div
              className="
                mt-3 p-3 rounded-lg
                border border-red-500/20
                bg-red-500/5
              "
            >
              <p className="text-xs text-red-400">
                Delete this notification?
                This cannot be undone.
              </p>

              <div
                className="
                  flex flex-wrap items-center
                  gap-2 mt-2
                "
              >
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={disabled}
                  className="
                    px-3 py-1.5 min-h-[44px] rounded-lg
                    bg-red-600 text-white
                    text-xs font-medium
                    hover:bg-red-700
                    disabled:opacity-50
                  "
                >
                  {busy
                    ? "Deleting..."
                    : "Delete"}
                </button>

                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setConfirmDelete(false);
                  }}
                  disabled={disabled}
                  className="
                    px-3 py-1.5 min-h-[44px] rounded-lg
                    text-xs text-muted
                    hover:bg-gray-500/10
                    disabled:opacity-50
                  "
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
