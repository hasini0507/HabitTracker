import DeleteAccount from "../components/DeleteAccount.jsx";
import { useEffect, useState } from "react";
import {
  User,
  Mail,
  CalendarDays,
  Palette,
  Bell,
  Globe,
  LockKeyhole,
  Eye,
  EyeOff,
  Save,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";

const AVATAR_COLORS = [
  "#7c3aed",
  "#2563eb",
  "#059669",
  "#ea580c",
  "#db2777",
  "#dc2626",
  "#0891b2",
  "#4f46e5",
];

const TIMEZONES = [
  "UTC",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Europe/London",
  "Europe/Paris",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Australia/Sydney",
];

const emptyPasswords = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

function profileFromUser(user) {
  return {
    name: user?.name || "",
    username: user?.username || "",
    bio: user?.bio || "",
    avatarColor: user?.avatarColor || "#7c3aed",
    timezone: user?.timezone || "UTC",
    morningMotivation: user?.morningMotivation ?? true,
  };
}

function Feedback({ feedback }) {
  if (!feedback) return null;

  const success = feedback.type === "success";
  const Icon = success ? CheckCircle2 : AlertCircle;

  return (
    <div
      role={success ? "status" : "alert"}
      className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
        success
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
      }`}
    >
      <Icon size={18} className="mt-0.5 shrink-0" />
      <span>{feedback.message}</span>
    </div>
  );
}

export default function Profile() {
 const { user, updateUser, logout } = useAuth();
const navigate = useNavigate();

  const [form, setForm] = useState(() =>
    profileFromUser(user)
  );

  const [passwords, setPasswords] =
    useState(emptyPasswords);

  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] =
    useState(false);

  const [profileFeedback, setProfileFeedback] =
    useState(null);

  const [passwordFeedback, setPasswordFeedback] =
    useState(null);

  const [visible, setVisible] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
  });

  useEffect(() => {
    setForm(profileFromUser(user));
  }, [user]);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));

    setProfileFeedback(null);
  };

  const handlePasswordChange = (event) => {
    const { name, value } = event.target;

    setPasswords((previous) => ({
      ...previous,
      [name]: value,
    }));

    setPasswordFeedback(null);
  };

  const toggleVisibility = (field) => {
    setVisible((previous) => ({
      ...previous,
      [field]: !previous[field],
    }));
  };

  // Save profile information
  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileFeedback(null);

    const name = form.name.trim();
    const username = form.username.trim().toLowerCase();

    if (!name || name.length > 80) {
      setProfileFeedback({
        type: "error",
        message: "Enter a valid name of up to 80 characters.",
      });
      return;
    }

    if (username && !/^[a-z0-9_]{3,24}$/.test(username)) {
      setProfileFeedback({
        type: "error",
        message:
          "Username must contain 3–24 letters, numbers or underscores.",
      });
      return;
    }

    if (user?.username && !username) {
      setProfileFeedback({
        type: "error",
        message: "Your existing username cannot be empty.",
      });
      return;
    }

    if (form.bio.trim().length > 250) {
      setProfileFeedback({
        type: "error",
        message: "Bio must not exceed 250 characters.",
      });
      return;
    }

    const payload = {
      name,
      bio: form.bio.trim(),
      avatarColor: form.avatarColor,
      timezone: form.timezone,
      morningMotivation: form.morningMotivation,
    };

    if (username) {
      payload.username = username;
    }

    try {
      setSaving(true);

      const response = await api.put(
        "/auth/profile",
        payload
      );

      updateUser(response.data.user);

      setProfileFeedback({
        type: "success",
        message:
          response.data.message ||
          "Profile updated successfully.",
      });
    } catch (error) {
      setProfileFeedback({
        type: "error",
        message:
          error.response?.data?.message ||
          "Unable to update profile. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  // Change account password
  const changePassword = async (event) => {
    event.preventDefault();
    setPasswordFeedback(null);

    const {
      currentPassword,
      newPassword,
      confirmPassword,
    } = passwords;

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordFeedback({
        type: "error",
        message: "Please complete all password fields.",
      });
      return;
    }

    if (newPassword.length < 8) {
      setPasswordFeedback({
        type: "error",
        message: "New password must be at least 8 characters.",
      });
      return;
    }

    if (new TextEncoder().encode(newPassword).length > 72) {
      setPasswordFeedback({
        type: "error",
        message: "New password must not exceed 72 bytes.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: "error",
        message: "New passwords do not match.",
      });
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordFeedback({
        type: "error",
        message:
          "New password must differ from your current password.",
      });
      return;
    }

    try {
      setChangingPassword(true);

      const response = await api.post(
        "/auth/change-password",
        {
          currentPassword,
          newPassword,
        }
      );

      setPasswords({ ...emptyPasswords });

      setVisible({
        currentPassword: false,
        newPassword: false,
        confirmPassword: false,
      });

      setPasswordFeedback({
        type: "success",
        message:
          response.data.message ||
          "Password changed successfully.",
      });
    } catch (error) {
      setPasswordFeedback({
        type: "error",
        message:
          error.response?.data?.message ||
          "Unable to change password. Please try again.",
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const joinedDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(
        "en-IN",
        {
          day: "numeric",
          month: "long",
          year: "numeric",
        }
      )
    : "Not available";

  const avatarInitial =
    form.name.trim().charAt(0).toUpperCase() || "U";

  const timezoneOptions = [
    ...new Set([
      ...TIMEZONES,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      form.timezone,
    ].filter(Boolean)),
  ];

  const passwordFields = [
    {
      name: "currentPassword",
      label: "Current password",
      placeholder: "Enter current password",
      autoComplete: "current-password",
    },
    {
      name: "newPassword",
      label: "New password",
      placeholder: "Enter new password",
      autoComplete: "new-password",
    },
    {
      name: "confirmPassword",
      label: "Confirm new password",
      placeholder: "Confirm new password",
      autoComplete: "new-password",
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* Page heading */}
      <div>
        <h1 className="text-3xl font-bold">
          My Profile
        </h1>

        <p className="text-muted mt-2 text-sm">
          Manage your personal information,
          preferences and account security.
        </p>
      </div>

      {/* Profile header */}
      <div className="card p-6 sm:p-8">
        <div className="flex flex-col items-center gap-5 sm:flex-row">
          <div
            className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full text-4xl font-bold text-white shadow-lg"
            style={{ backgroundColor: form.avatarColor }}
          >
            {avatarInitial}
          </div>

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <h2 className="break-words text-2xl font-bold">
              {user?.name || "Habit Tracker User"}
            </h2>

            <p className="mt-1 text-sm text-muted">
              {user?.username
                ? `@${user.username}`
                : "Username not set"}
            </p>

            <div className="mt-3 flex flex-wrap justify-center gap-4 text-sm text-muted sm:justify-start">
              <span className="flex items-center gap-2 break-all">
                <Mail size={16} />
                {user?.email}
              </span>

              <span className="flex items-center gap-2">
                <CalendarDays size={16} />
                Joined {joinedDate}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <ShieldCheck size={16} />
            Active account
          </div>
        </div>
      </div>

      <form
        onSubmit={saveProfile}
        className="space-y-6"
      >
        {/* Personal information */}
        <section className="card space-y-5 p-6">
          <div className="flex items-center gap-3">
            <User size={22} className="text-violet-500" />

            <div>
              <h2 className="text-lg font-semibold">
                Personal Information
              </h2>

              <p className="text-muted text-sm">
                Update your public profile details.
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="label" htmlFor="name">
                Full name
              </label>

              <input
                id="name"
                name="name"
                type="text"
                className="input w-full"
                value={form.name}
                onChange={handleChange}
                maxLength={80}
                autoComplete="name"
                required
              />
            </div>

            <div>
              <label className="label" htmlFor="username">
                Username
              </label>

              <input
                id="username"
                name="username"
                type="text"
                className="input w-full"
                placeholder="your_username"
                value={form.username}
                onChange={handleChange}
                maxLength={24}
                autoComplete="username"
              />

              <p className="mt-1 text-xs text-muted">
                3–24 letters, numbers or underscores.
              </p>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="email">
              Email address
            </label>

            <div className="relative">
              <input
                id="email"
                type="email"
                className="input w-full cursor-not-allowed pr-12 opacity-70"
                value={user?.email || ""}
                readOnly
              />

              <LockKeyhole
                size={17}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted"
              />
            </div>

            <p className="mt-1 text-xs text-muted">
              Your registered email cannot be changed here.
            </p>
          </div>

          <div>
            <label className="label" htmlFor="bio">
              Bio
            </label>

            <textarea
              id="bio"
              name="bio"
              className="input min-h-[110px] w-full resize-y"
              placeholder="Tell us a little about yourself..."
              value={form.bio}
              onChange={handleChange}
              maxLength={250}
              rows={4}
            />

            <p className="mt-1 text-right text-xs text-muted">
              {form.bio.length}/250 characters
            </p>
          </div>
        </section>

        {/* Avatar customization */}
        <section className="card space-y-5 p-6">
          <div className="flex items-center gap-3">
            <Palette
              size={22}
              className="text-violet-500"
            />

            <div>
              <h2 className="text-lg font-semibold">
                Appearance
              </h2>

              <p className="text-muted text-sm">
                Personalize your profile avatar.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {AVATAR_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                title={color}
                aria-label={`Select avatar color ${color}`}
                aria-pressed={form.avatarColor === color}
                onClick={() => {
                  setForm((previous) => ({
                    ...previous,
                    avatarColor: color,
                  }));

                  setProfileFeedback(null);
                }}
                style={{ backgroundColor: color }}
                className={`flex h-11 w-11 items-center justify-center rounded-full text-white transition hover:scale-110 ${
                  form.avatarColor === color
                    ? "ring-2 ring-violet-500 ring-offset-2"
                    : ""
                }`}
              >
                {form.avatarColor === color && (
                  <CheckCircle2 size={20} />
                )}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full text-xl font-bold text-white"
              style={{ backgroundColor: form.avatarColor }}
            >
              {avatarInitial}
            </div>

            <span className="text-sm text-muted">
              Avatar preview
            </span>
          </div>
        </section>

        {/* Preferences */}
        <section className="card space-y-5 p-6">
          <div className="flex items-center gap-3">
            <Bell size={22} className="text-violet-500" />

            <div>
              <h2 className="text-lg font-semibold">
                Account Preferences
              </h2>

              <p className="text-muted text-sm">
                Customize your Habit Tracker experience.
              </p>
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-gray-500/20 p-4">
            <div>
              <p className="font-medium">
                Morning Motivation
              </p>

              <p className="mt-1 text-sm text-muted">
                Show personalized AI morning motivation.
              </p>
            </div>

            <div className="relative shrink-0">
              <input
                type="checkbox"
                name="morningMotivation"
                checked={form.morningMotivation}
                onChange={handleChange}
                className="peer sr-only"
              />

              <div className="h-6 w-11 rounded-full bg-gray-400 transition peer-checked:bg-violet-600 peer-focus-visible:ring-2 peer-focus-visible:ring-violet-500" />

              <div className="absolute left-1 top-1 h-4 w-4 rounded-full bg-white transition peer-checked:translate-x-5" />
            </div>
          </label>

          <div>
            <label
              htmlFor="timezone"
              className="label flex items-center gap-2"
            >
              <Globe size={16} />
              Timezone
            </label>

            <select
              id="timezone"
              name="timezone"
              className="input w-full"
              value={form.timezone}
              onChange={handleChange}
            >
              {timezoneOptions.map((timezone) => (
                <option key={timezone} value={timezone}>
                  {timezone}
                </option>
              ))}
            </select>

            <p className="mt-2 text-xs text-muted">
              This preference will be used for future habit
              reminders and daily notifications.
            </p>
          </div>
        </section>

        <Feedback feedback={profileFeedback} />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="btn-primary flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Save size={18} />
            )}

            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>

      {/* Account security */}
      <section className="card space-y-5 p-6">
        <div className="flex items-center gap-3">
          <LockKeyhole
            size={22}
            className="text-violet-500"
          />

          <div>
            <h2 className="text-lg font-semibold">
              Account Security
            </h2>

            <p className="text-muted text-sm">
              Change your password to protect your account.
            </p>
          </div>
        </div>

        <form
          onSubmit={changePassword}
          className="space-y-5"
        >
          {passwordFields.map((field) => (
            <div key={field.name}>
              <label
                className="label"
                htmlFor={field.name}
              >
                {field.label}
              </label>

              <div className="relative">
                <input
                  id={field.name}
                  name={field.name}
                  type={
                    visible[field.name]
                      ? "text"
                      : "password"
                  }
                  className="input w-full pr-12"
                  placeholder={field.placeholder}
                  value={passwords[field.name]}
                  onChange={handlePasswordChange}
                  autoComplete={field.autoComplete}
                  required
                />

                <button
                  type="button"
                  aria-label={
                    visible[field.name]
                      ? `Hide ${field.label.toLowerCase()}`
                      : `Show ${field.label.toLowerCase()}`
                  }
                  onClick={() =>
                    toggleVisibility(field.name)
                  }
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted"
                >
                  {visible[field.name] ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>
          ))}

          <div className="rounded-xl bg-violet-500/10 p-4 text-sm">
            <p className="mb-2 font-medium">
              Password requirements
            </p>

            <ul className="list-inside list-disc space-y-1 text-muted">
              <li>At least 8 characters</li>
              <li>Maximum 72 bytes</li>
              <li>Different from your current password</li>
              <li>New passwords must match</li>
            </ul>
          </div>

          <Feedback feedback={passwordFeedback} />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={changingPassword}
              className="btn-primary flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {changingPassword ? (
                <Loader2
                  size={18}
                  className="animate-spin"
                />
              ) : (
                <ShieldCheck size={18} />
              )}

              {changingPassword
                ? "Changing Password..."
                : "Change Password"}
            </button>

            <DeleteAccount />
          </div>
        </form>
      </section>
    </div>
  );
}
