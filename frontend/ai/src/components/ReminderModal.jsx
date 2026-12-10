import { useEffect, useState } from "react";

import {
  Bell,
  BellRing,
  X,
  Clock,
  CalendarDays,
  Mail,
  Monitor,
  Save,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";

import {
  getHabitReminder,
  createReminder,
  updateReminder,
  deleteReminder,
} from "../api/reminderApi";

import { requestBrowserNotificationPermission } from "../utils/browserNotifications.js";

import {
  isAndroidApp,
  initializeLocalNotifications,
  checkExactAlarmPermission,
  openExactAlarmSettings,
} from "../services/localNotificationService.js";

const DAYS = [
  { value: 0, label: "Sun" },
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

function getDefaultSettings() {
  return {
    enabled: true,
    time: "08:00",
    frequency: "daily",
    daysOfWeek: [...ALL_DAYS],
    channels: {
      inApp: true,
      browser: false,
      email: false,
    },
    message: "",
  };
}

export default function ReminderModal({
  habit,
  onClose,
  onSaved,
}) {
  const { user } = useAuth();

  const habitId = habit?._id;

  const [reminderId, setReminderId] =
    useState(null);

  const [settings, setSettings] =
    useState(getDefaultSettings);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [deleting, setDeleting] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [loadFailed, setLoadFailed] =
    useState(false);

  const [confirmDelete, setConfirmDelete] =
    useState(false);

  const busy = saving || deleting;

  // Load existing reminder settings
  useEffect(() => {
    let cancelled = false;

    async function loadReminder() {
      setLoading(true);
      setError("");
      setSuccess("");
      setLoadFailed(false);
      setConfirmDelete(false);
      setReminderId(null);
      setSettings(getDefaultSettings());

      try {
        if (!habitId) {
          throw new Error("Invalid habit.");
        }

        const response =
          await getHabitReminder(habitId);

        if (cancelled) return;

        const reminder = response.reminder;

        if (reminder) {
          setReminderId(reminder._id);

          setSettings({
            enabled: reminder.enabled ?? true,

            time: reminder.time || "08:00",

            frequency:
              reminder.frequency || "daily",

            daysOfWeek:
              reminder.daysOfWeek?.length
                ? reminder.daysOfWeek
                : [...ALL_DAYS],

            channels: {
              inApp:
                reminder.channels?.inApp ?? true,

              browser:
                reminder.channels?.browser ?? false,

              email:
                reminder.channels?.email ?? false,
            },

            message: reminder.message || "",
          });
        }
      } catch (err) {
        if (cancelled) return;

        setLoadFailed(true);

        setError(
          err.response?.data?.message ||
          err.message ||
          "Unable to load reminder settings."
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadReminder();

    return () => {
      cancelled = true;
    };
  }, [habitId]);

  // Close modal using Escape
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape" && !busy) {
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
  }, [onClose, busy]);

  // Prevent background scrolling
  useEffect(() => {
    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow =
        previousOverflow;
    };
  }, []);

  // Update a reminder field
  function updateField(field, value) {
    setSettings((previous) => ({
      ...previous,
      [field]: value,
    }));

    setError("");
    setSuccess("");
  }

  // Update notification channel
  function updateChannel(channel, checked) {
    setSettings((previous) => ({
      ...previous,

      channels: {
        ...previous.channels,
        [channel]: checked,
      },
    }));

    setError("");
    setSuccess("");
  }

  // Select or deselect a weekday
  function toggleDay(day) {
    setSettings((previous) => {
      const selected =
        previous.daysOfWeek.includes(day);

      const daysOfWeek = selected
        ? previous.daysOfWeek.filter(
            (value) => value !== day
          )
        : [...previous.daysOfWeek, day]
            .sort((a, b) => a - b);

      return {
        ...previous,
        daysOfWeek,
      };
    });

    setError("");
    setSuccess("");
  }

  // Validate reminder settings
  function validateSettings() {
    if (!habitId) {
      return "Invalid habit.";
    }

    if (
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(
        settings.time
      )
    ) {
      return "Please select a valid reminder time.";
    }

    if (
      settings.frequency === "weekly" &&
      settings.daysOfWeek.length === 0
    ) {
      return "Please select at least one day.";
    }

    if (
      settings.enabled &&
      !settings.channels.inApp &&
      !settings.channels.browser &&
      !settings.channels.email
    ) {
      return "Select at least one supported notification channel.";
    }

    if (settings.message.length > 250) {
      return "Reminder message cannot exceed 250 characters.";
    }

    return "";
  }

  // Create or update reminder
  async function handleSave(event) {
    event.preventDefault();

    if (busy || loading || loadFailed) return;

    setError("");
    setSuccess("");

    const validationError =
      validateSettings();

    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);

    let savedReminder;

    try {
      const payload = {
        habitId,

        enabled: settings.enabled,

        time: settings.time,

        frequency: settings.frequency,

        daysOfWeek:
          settings.frequency === "daily"
            ? [...ALL_DAYS]
            : settings.daysOfWeek,

        channels: {
          inApp: settings.channels.inApp,
          email: settings.channels.email,
          browser: settings.channels.browser,
        },

        message: settings.message.trim(),
      };

      const response = reminderId
        ? await updateReminder(
            reminderId,
            payload
          )
        : await createReminder(payload);

      savedReminder = response.reminder;

      setReminderId(savedReminder._id);

      setSuccess(
        response.message ||
        "Reminder saved successfully."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to save reminder."
      );

      return;
    } finally {
      setSaving(false);
    }

    onSaved?.(savedReminder);
  }

  // Delete reminder
  async function handleDelete() {
    if (!reminderId || busy) return;

    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setDeleting(true);
    setError("");
    setSuccess("");

    try {
      await deleteReminder(reminderId);

      setReminderId(null);
      setSettings(getDefaultSettings());
      setConfirmDelete(false);

      setSuccess(
        "Reminder deleted successfully."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to delete reminder."
      );

      return;
    } finally {
      setDeleting(false);
    }

    onSaved?.(null);
  }

  // Format time for reminder summary
  function formatTime(time) {
    if (!time) return "--:--";

    const [hour, minute] =
      time.split(":").map(Number);

    const period = hour >= 12 ? "PM" : "AM";

    const displayHour = hour % 12 || 12;

    return `${displayHour}:${String(
      minute
    ).padStart(2, "0")} ${period}`;
  }

  // Generate frequency summary
  function getFrequencySummary() {
    if (settings.frequency === "daily") {
      return "Every day";
    }

    return DAYS
      .filter((day) =>
        settings.daysOfWeek.includes(day.value)
      )
      .map((day) => day.label)
      .join(", ");
  }

  return (
    <div
      className="
        fixed inset-0 z-[80]
        flex items-end sm:items-center justify-center
        bg-black/70 backdrop-blur-sm
        p-4
      "
      onClick={() => {
        if (!busy) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reminder-modal-title"
        className="
          card w-full max-w-lg
          max-h-[90dvh]
          overflow-y-auto
          p-3 md:p-6 shadow-2xl
        "
        onClick={(event) =>
          event.stopPropagation()
        }
      >
        {/* Modal header */}
        <div className="flex items-center gap-3 mb-6">
          <div
            className="
              p-3 rounded-xl
              bg-orange-500/10
              text-orange-500
            "
          >
            <BellRing size={24} />
          </div>

          <div className="flex-1 min-w-0">
            <h2
              id="reminder-modal-title"
              className="text-xl font-bold"
            >
              Reminder Settings
            </h2>

            <p className="text-xs md:text-sm text-muted break-words">
              {habit?.name || "Habit"}
            </p>
          </div>

          <button
            type="button"
            aria-label="Close reminder settings"
            onClick={onClose}
            disabled={busy}
            className="
              p-2 rounded-lg
              hover:bg-white/10
              disabled:opacity-50
            "
          >
            <X size={20} />
          </button>
        </div>

        {/* Loading state */}
        {loading ? (
          <div
            className="
              flex flex-col items-center
              justify-center py-16 gap-3
            "
          >
            <Loader2
              size={30}
              className="
                animate-spin
                text-orange-500
              "
            />

            <p className="text-sm text-muted">
              Loading reminder settings...
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSave}
            className="space-y-5"
          >
            {/* Error message */}
            {error && (
              <div
                role="alert"
                className="
                  flex items-start gap-3
                  rounded-xl p-3
                  bg-red-500/10
                  border border-red-500/20
                  text-red-400 text-sm
                "
              >
                <AlertCircle
                  size={18}
                  className="shrink-0"
                />

                <span>{error}</span>
              </div>
            )}

            {/* Success message */}
            {success && (
              <div
                role="status"
                className="
                  flex items-start gap-3
                  rounded-xl p-3
                  bg-green-500/10
                  border border-green-500/20
                  text-green-500 text-sm
                "
              >
                <CheckCircle2
                  size={18}
                  className="shrink-0"
                />

                <span>{success}</span>
              </div>
            )}

            <fieldset
              disabled={busy || loadFailed}
              className="space-y-5"
            >
              {/* Enable reminder toggle */}
              <div
                className="
                  flex items-center
                  justify-between gap-4
                  glass rounded-xl p-4
                "
              >
                <div>
                  <p className="font-semibold">
                    Enable reminder
                  </p>

                  <p className="text-xs text-muted mt-1">
                    Receive reminders for this habit
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-label="Enable reminder"
                  aria-checked={settings.enabled}
                  onClick={() =>
                    updateField(
                      "enabled",
                      !settings.enabled
                    )
                  }
                  className={`
                    relative w-12 h-7
                    shrink-0 rounded-full
                    transition-colors
                    ${
                      settings.enabled
                        ? "bg-orange-500"
                        : "bg-gray-500"
                    }
                  `}
                >
                  <span
                    className={`
                      absolute top-1 left-1
                      w-5 h-5 rounded-full
                      bg-white shadow
                      transition-transform
                      ${
                        settings.enabled
                          ? "translate-x-5"
                          : "translate-x-0"
                      }
                    `}
                  />
                </button>
              </div>

              {/* Reminder time */}
              <div>
                <label
                  htmlFor="reminder-time"
                  className="label flex items-center gap-2"
                >
                  <Clock
                    size={16}
                    className="text-orange-500"
                  />

                  Reminder time
                </label>

                <input
                  id="reminder-time"
                  type="time"
                  value={settings.time}
                  onChange={(event) =>
                    updateField(
                      "time",
                      event.target.value
                    )
                  }
                  className="input w-full"
                  required
                />

                <p className="text-xs text-muted mt-2">
                  Timezone: {user?.timezone || "Asia/Kolkata"}
                </p>
              </div>

              {/* Frequency selection */}
              <div>
                <label
                  className="label flex items-center gap-2"
                >
                  <CalendarDays
                    size={16}
                    className="text-orange-500"
                  />

                  Frequency
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                  {["daily", "weekly"].map(
                    (frequency) => (
                      <button
                        key={frequency}
                        type="button"
                        aria-pressed={
                          settings.frequency ===
                          frequency
                        }
                        onClick={() =>
                          updateField(
                            "frequency",
                            frequency
                          )
                        }
                        className={`
                          rounded-xl p-3
                          border text-sm
                          font-medium
                          capitalize transition
                          ${
                            settings.frequency ===
                            frequency
                              ? `
                                border-orange-500
                                bg-orange-500/10
                                text-orange-500
                              `
                              : `
                                border-gray-500/20
                                hover:border-orange-500/50
                              `
                          }
                        `}
                      >
                        {frequency}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Weekly day selection */}
              {settings.frequency === "weekly" && (
                <div>
                  <label className="label">
                    Select reminder days
                  </label>

                  <div className="grid grid-cols-4 min-[420px]:grid-cols-7 gap-2">
                    {DAYS.map((day) => {
                      const selected =
                        settings.daysOfWeek.includes(
                          day.value
                        );

                      return (
                        <button
                          key={day.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            toggleDay(day.value)
                          }
                          className={`
                            py-3 rounded-lg
                            text-xs font-medium
                            transition
                            ${
                              selected
                                ? `
                                  bg-orange-500
                                  text-white
                                `
                                : `
                                  glass
                                  hover:bg-orange-500/10
                                `
                            }
                          `}
                        >
                          {day.label}
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-xs text-muted mt-2">
                    {settings.daysOfWeek.length} days selected
                  </p>
                </div>
              )}

              {/* Notification channels */}
              <div>
                <label className="label">
                  Notification channels
                </label>

                <div className="space-y-3">
                  {/* In-app channel */}
                  <label
                    className="
                      glass rounded-xl p-3
                      flex items-center gap-3
                      cursor-pointer
                    "
                  >
                    <Bell
                      size={20}
                      className="text-orange-500 shrink-0"
                    />

                    <div className="flex-1">
                      <p className="text-sm font-medium">
                        In-app notifications
                      </p>

                      <p className="text-xs text-muted">
                        Receive alerts inside Habit Tracker
                      </p>
                    </div>

                    <input
                      type="checkbox"
                      checked={settings.channels.inApp}
                      onChange={(event) =>
                        updateChannel(
                          "inApp",
                          event.target.checked
                        )
                      }
                      className="
                        w-4 h-4
                        accent-orange-500
                      "
                    />
                  </label>

                  {/* Email channel */}
                  <label
                    className="
                      glass rounded-xl p-3
                      flex items-center gap-3
                      cursor-pointer
                    "
                  >
                    <Mail
                      size={20}
                      className="text-orange-500 shrink-0"
                    />

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">
                        Email reminders
                      </p>

                      <p className="text-xs text-muted break-all">
                        {user?.email ||
                          "Your registered email address"}
                      </p>
                    </div>

                    <input
                      type="checkbox"
                      checked={settings.channels.email}
                      onChange={(event) =>
                        updateChannel(
                          "email",
                          event.target.checked
                        )
                      }
                      className="
                        w-4 h-4
                        accent-orange-500
                      "
                    />
                  </label>

                  {/* Browser channel */}
                  <label className="glass rounded-xl p-3 flex items-center gap-3 cursor-pointer">
                    <Monitor size={20} className="text-orange-500 shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">
                        {isAndroidApp() ? "Offline phone notifications" : "Browser notifications"}
                      </p>
                      <p className="text-xs text-muted">
                        {isAndroidApp()
                          ? "Receive scheduled habit reminders even without internet."
                          : "Show system alerts while the app is open. Also saved in notification history."}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.channels.browser}
                      onChange={async (event) => {
                        if (!event.target.checked) {
                          updateChannel("browser", false);
                          return;
                        }

                        try {
                          if (isAndroidApp()) {
                            const granted = await initializeLocalNotifications();
                            if (!granted) {
                              setError("Please allow phone notifications in Android settings.");
                              return;
                            }

                            const exactAllowed = await checkExactAlarmPermission();
                            if (!exactAllowed) {
                              setError("Allow alarms and reminders in Android settings, then enable this option again.");
                              await openExactAlarmSettings();
                              return;
                            }

                            updateChannel("browser", true);
                            return;
                          }

                          const permission = await requestBrowserNotificationPermission();
                          if (permission === "granted") {
                            updateChannel("browser", true);
                          } else {
                            setError("Browser notifications unavailable or blocked. Check browser site permissions.");
                          }
                        } catch (err) {
                          setError(err.message || "Unable to enable notifications.");
                        }
                      }}
                      className="w-4 h-4 accent-orange-500"
                    />
                  </label>
                </div>
              </div>

              {/* Custom reminder message */}
              <div>
                <label
                  htmlFor="reminder-message"
                  className="label"
                >
                  Custom message (optional)
                </label>

                <textarea
                  id="reminder-message"
                  rows={3}
                  maxLength={250}
                  value={settings.message}
                  onChange={(event) =>
                    updateField(
                      "message",
                      event.target.value
                    )
                  }
                  placeholder="It's time to complete your habit..."
                  className="
                    input w-full
                    resize-none
                  "
                />

                <p className="text-xs text-muted text-right mt-1">
                  {settings.message.length}/250 characters
                </p>
              </div>

              {/* Reminder summary */}
              <div
                className="
                  rounded-xl p-4
                  border border-orange-500/20
                  bg-orange-500/5
                  flex items-start gap-3
                "
              >
                <Clock
                  size={20}
                  className="text-orange-500 shrink-0"
                />

                <div>
                  <p className="text-sm font-semibold">
                    Reminder summary
                  </p>

                  {settings.enabled ? (
                    <>
                      <p className="text-sm text-muted mt-1">
                        {formatTime(settings.time)}
                        {" · "}
                        {getFrequencySummary()}
                      </p>

                      <p className="text-xs text-muted mt-1">
                        {user?.timezone || "Asia/Kolkata"}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-muted mt-1">
                      Reminder is disabled.
                    </p>
                  )}
                </div>
              </div>
            </fieldset>

            {/* Delete confirmation */}
            {confirmDelete && (
              <div
                className="
                  rounded-xl p-4
                  border border-red-500/20
                  bg-red-500/10
                "
              >
                <p className="text-sm font-semibold text-red-400">
                  Delete this reminder?
                </p>

                <p className="text-xs text-muted mt-1">
                  This removes the reminder settings.
                  Your habit will not be deleted.
                </p>

                <div className="flex flex-wrap gap-2 mt-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setConfirmDelete(false)
                    }
                    className="
                      glass rounded-lg
                      px-4 py-2 text-sm
                    "
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDelete}
                    className="
                      bg-red-600
                      hover:bg-red-700
                      text-white rounded-lg
                      px-4 py-2 text-sm
                      flex items-center gap-2
                    "
                  >
                    {deleting && (
                      <Loader2
                        size={16}
                        className="animate-spin"
                      />
                    )}

                    Confirm delete
                  </button>
                </div>
              </div>
            )}

            {/* Footer actions */}
            <div className="flex flex-wrap gap-2 pt-2">
              {reminderId && !confirmDelete && (
                <button
                  type="button"
                  disabled={busy || loadFailed}
                  onClick={handleDelete}
                  className="
                    flex items-center
                    justify-center gap-2
                    rounded-xl px-4 py-3
                    border border-red-500/20
                    text-red-400
                    hover:bg-red-500/10
                    disabled:opacity-50
                  "
                >
                  <Trash2 size={17} />

                  Delete
                </button>
              )}

              <button
                type="submit"
                disabled={
                  busy ||
                  loadFailed ||
                  confirmDelete
                }
                className="
                  btn-primary flex-1
                  flex items-center
                  justify-center gap-2
                  disabled:opacity-50
                "
              >
                {saving ? (
                  <>
                    <Loader2
                      size={18}
                      className="animate-spin"
                    />

                    Saving...
                  </>
                ) : (
                  <>
                    <Save size={18} />

                    Save reminder
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
