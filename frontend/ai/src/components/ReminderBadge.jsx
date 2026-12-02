
import {
  Bell,
  BellRing,
  BellOff,
  Clock,
  Mail,
  Monitor,
  CalendarDays,
  Settings2,
} from "lucide-react";

const DAYS = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
];

// Convert 24-hour time to 12-hour time
function formatTime(time) {
  if (
    typeof time !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  ) {
    return "--:--";
  }

  const [hour, minute] =
    time.split(":").map(Number);

  const period = hour >= 12 ? "PM" : "AM";

  const displayHour = hour % 12 || 12;

  return `${displayHour}:${String(
    minute
  ).padStart(2, "0")} ${period}`;
}

// Generate reminder frequency label
function formatFrequency(reminder) {
  if (reminder.frequency === "daily") {
    return "Every day";
  }

  const days = reminder.daysOfWeek || [];

  if (days.length === 7) {
    return "Every day";
  }

  if (
    days.length === 5 &&
    [1, 2, 3, 4, 5].every(
      (day) => days.includes(day)
    )
  ) {
    return "Weekdays";
  }

  if (
    days.length === 2 &&
    days.includes(0) &&
    days.includes(6)
  ) {
    return "Weekends";
  }

  return [...days]
    .sort((a, b) => a - b)
    .map((day) => DAYS[day])
    .filter(Boolean)
    .join(", ") || "Weekly";
}

// Format next scheduled reminder
function formatNextRun(date, timezone) {
  if (!date) return null;

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return null;
  }

  try {
    return new Intl.DateTimeFormat(
      undefined,
      {
        timeZone: timezone || "UTC",
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }
    ).format(parsedDate);
  } catch {
    return null;
  }
}

export default function ReminderBadge({
  reminder = null,
  timezone = "UTC",
  onClick,
  compact = false,
  loading = false,
  disabled = false,
}) {
  const hasReminder = Boolean(reminder);

  const isEnabled =
    hasReminder && reminder.enabled;

  const nextRun = isEnabled
    ? formatNextRun(
        reminder.nextRunAt,
        timezone
      )
    : null;

  function handleClick(event) {
    event.stopPropagation();

    if (!disabled && !loading) {
      onClick?.();
    }
  }

  // Loading state
  if (loading) {
    return (
      <div
        role="status"
        aria-label="Loading reminder"
        className="
          flex items-center gap-2
          text-xs text-muted
          animate-pulse
        "
      >
        <Bell size={15} />

        <span>Loading reminder...</span>
      </div>
    );
  }

  // No reminder configured
  if (!hasReminder) {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled}
        className="
          inline-flex items-center gap-2
          px-3 py-2 rounded-lg
          border border-dashed
          border-orange-500/30
          text-orange-500 text-xs
          font-medium
          hover:bg-orange-500/10
          hover:border-orange-500
          transition-all
          disabled:opacity-50
          disabled:cursor-not-allowed
        "
        title="Configure habit reminder"
        aria-label="Set habit reminder"
      >
        <Bell size={15} />

        Set reminder
      </button>
    );
  }

  // Compact badge mode
  if (compact) {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled}
        title={
          isEnabled
            ? `Reminder at ${formatTime(
                reminder.time
              )}`
            : "Reminder disabled"
        }
        className={`
          inline-flex items-center gap-1.5
          px-2.5 py-1.5 rounded-full
          text-xs font-medium
          transition-all
          disabled:opacity-50
          disabled:cursor-not-allowed
          ${
            isEnabled
              ? `
                bg-orange-500/10
                text-orange-500
                border border-orange-500/20
                hover:bg-orange-500/20
              `
              : `
                bg-gray-500/10
                text-muted
                border border-gray-500/20
              `
          }
        `}
      >
        {isEnabled ? (
          <BellRing size={14} />
        ) : (
          <BellOff size={14} />
        )}

        {isEnabled
          ? formatTime(reminder.time)
          : "Reminder off"}
      </button>
    );
  }

  // Full reminder information
  return (
    <div
      className={`
        rounded-xl p-3
        border transition-all
        ${
          isEnabled
            ? `
              bg-orange-500/5
              border-orange-500/20
            `
            : `
              bg-gray-500/5
              border-gray-500/20
            `
        }
      `}
    >
      {/* Reminder header */}
      <div className="flex items-center gap-3">
        <div
          className={`
            p-2 rounded-lg shrink-0
            ${
              isEnabled
                ? `
                  bg-orange-500/10
                  text-orange-500
                `
                : `
                  bg-gray-500/10
                  text-muted
                `
            }
          `}
        >
          {isEnabled ? (
            <BellRing size={18} />
          ) : (
            <BellOff size={18} />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p
            className={`
              text-sm font-semibold
              ${
                isEnabled
                  ? "text-orange-500"
                  : "text-muted"
              }
            `}
          >
            {isEnabled
              ? "Reminder active"
              : "Reminder disabled"}
          </p>

          <p className="text-xs text-muted mt-0.5">
            {isEnabled
              ? formatTime(reminder.time)
              : "Notifications are turned off"}
          </p>
        </div>

        {/* Open reminder settings */}
        <button
          type="button"
          onClick={handleClick}
          disabled={disabled}
          aria-label="Edit reminder settings"
          title="Edit reminder settings"
          className="
            p-2 rounded-lg
            text-muted
            hover:text-orange-500
            hover:bg-orange-500/10
            transition-all
            disabled:opacity-50
            disabled:cursor-not-allowed
          "
        >
          <Settings2 size={17} />
        </button>
      </div>

      {/* Active reminder details */}
      {isEnabled && (
        <div className="mt-3 space-y-2">
          {/* Frequency */}
          <div
            className="
              flex items-center gap-2
              text-xs text-muted
            "
          >
            <CalendarDays
              size={14}
              className="text-orange-500"
            />

            <span>
              {formatFrequency(reminder)}
            </span>
          </div>

          {/* Next scheduled execution */}
          {nextRun && (
            <div
              className="
                flex items-center gap-2
                text-xs text-muted
              "
            >
              <Clock
                size={14}
                className="text-orange-500"
              />

              <span>
                Next: {nextRun}
              </span>
            </div>
          )}

          {/* Notification channels */}
          <div className="flex flex-wrap gap-2 pt-1">
            {reminder.channels?.inApp && (
              <span
                className="
                  inline-flex items-center
                  gap-1 px-2 py-1
                  rounded-md
                  bg-orange-500/10
                  text-orange-500
                  text-[10px] font-medium
                "
                title="In-app notifications enabled"
              >
                <Bell size={12} />

                In-app
              </span>
            )}

            {reminder.channels?.email && (
              <span
                className="
                  inline-flex items-center
                  gap-1 px-2 py-1
                  rounded-md
                  bg-blue-500/10
                  text-blue-400
                  text-[10px] font-medium
                "
                title="Email reminders enabled"
              >
                <Mail size={12} />

                Email
              </span>
            )}

            {reminder.channels?.browser && (
              <span
                className="
                  inline-flex items-center
                  gap-1 px-2 py-1
                  rounded-md
                  bg-purple-500/10
                  text-purple-400
                  text-[10px] font-medium
                "
                title="Browser delivery is not implemented yet"
              >
                <Monitor size={12} />

                Browser (pending)
              </span>
            )}
          </div>

          {/* Custom reminder message */}
          {reminder.message && (
            <p
              className="
                text-xs text-muted
                italic break-words
                border-t border-gray-500/10
                pt-2 mt-2
              "
            >
              "{reminder.message}"
            </p>
          )}
        </div>
      )}
    </div>
  );
}
