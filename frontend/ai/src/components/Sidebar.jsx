import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  ListChecks,
  CalendarDays,
  Brain,
  BarChart3,
  Users,
  UserCircle,
  Trophy,
  LogOut,
  Settings,
  Sparkles,
  Sun,
  Moon,
} from "lucide-react";
import NotificationBell from "./NotificationBell.jsx";
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import Modal from "./Modal.jsx";
import api from "../api/axios.js";

const nav = [
  {
    to: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
  },
  {
    to: "/habits",
    label: "Habits",
    icon: ListChecks,
  },
  {
    to: "/weekly",
    label: "Weekly",
    icon: CalendarDays,
  },
  {
    to: "/insights",
    label: "Insights",
    icon: Brain,
  },
  {
    to: "/stats",
    label: "Statistics",
    icon: BarChart3,
  },
  {
    to: "/friends",
    label: "Friends",
    icon: Users,
  },
  {
    to: "/achievements",
    label: "Achievements",
    icon: Trophy,
  },
  {
    to: "/profile",
    label: "Profile",
    icon: UserCircle,
  },
];

export default function Sidebar() {
  const { user, logout, updateUser } = useAuth();
  const { theme, toggle } = useTheme();

  const [settingsOpen, setSettingsOpen] =
    useState(false);

  const [morning, setMorning] = useState(
    user?.morningMotivation ?? true
  );

  const [name, setName] = useState(
    user?.name || ""
  );

  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState("");

  // Refresh incoming friend requests
  useEffect(() => {
    let active = true;

    const refresh = async () => {
      try {
        const res = await api.get("/friends/overview");

        if (active) {
          setPending(res.data.incoming?.length || 0);
        }
      } catch {
        // Keep the previous count if the request fails
      }
    };

    refresh();

    const timer = setInterval(refresh, 30000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  // Open settings with the latest account details
  const openSettings = () => {
    setName(user?.name || "");
    setMorning(user?.morningMotivation ?? true);
    setError("");
    setSettingsOpen(true);
  };

  // Save quick settings
  const save = async () => {
    setError("");

    const normalizedName = name.trim();

    if (!normalizedName) {
      setError("Display name cannot be empty.");
      return;
    }

    if (normalizedName.length > 80) {
      setError(
        "Display name must not exceed 80 characters."
      );
      return;
    }

    setSaving(true);

    try {
      const res = await api.put("/auth/profile", {
        name: normalizedName,
        morningMotivation: morning,
      });

      updateUser(res.data.user);
      setSettingsOpen(false);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to save settings. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const avatarColor =
    typeof user?.avatarColor === "string" &&
    /^#[0-9a-fA-F]{6}$/.test(user.avatarColor)
      ? user.avatarColor
      : null;

  const avatarInitial =
    user?.avatar ||
    user?.name?.charAt(0).toUpperCase() ||
    "U";

  return (
    <aside className="hidden md:flex md:flex-col w-64 fixed inset-y-0 left-0 z-30 glass border-r">

      {/* Application logo */}
      <div className="px-6 py-5 border-b divider">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-lg shadow-brand-500/30">
            <Sparkles size={18} />
          </div>

          <div className="font-semibold text-lg tracking-tight">
            AI Habit Tracker
          </div>
        </div>
      </div>

      {/* Notification Center — outside scrollable navigation */}
      <div className="relative z-40 shrink-0 px-3 py-3 border-b divider">
        <NotificationBell
          showLabel={true}
          size={20}
          placement="right"
        />
      </div>

      {/* Main navigation */}
      <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-1">
        {nav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                isActive
                  ? "bg-gradient-to-r from-brand-500/15 to-brand-500/5 text-brand-700 dark:text-brand-300 ring-1 ring-brand-500/20"
                  : "text-soft hover:bg-[var(--surface-hover)]"
              }`
            }
          >
            <Icon size={18} />

            {label}

            {/* Pending friend requests */}
            {to === "/friends" && pending > 0 && (
              <span className="ml-auto min-w-5 h-5 px-1 rounded-full bg-brand-500 text-white text-[11px] flex items-center justify-center">
                {pending}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom sidebar controls */}
      <div className="p-3 border-t divider space-y-1 shrink-0">

        {/* Theme toggle */}
        <button
          type="button"
          onClick={toggle}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-soft hover:bg-[var(--surface-hover)] transition"
        >
          {theme === "dark" ? (
            <Sun size={18} />
          ) : (
            <Moon size={18} />
          )}

          {theme === "dark"
            ? "Light mode"
            : "Dark mode"}
        </button>

        {/* Quick settings */}
        <button
          type="button"
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-soft hover:bg-[var(--surface-hover)] transition"
          onClick={openSettings}
        >
          <Settings size={18} />
          Settings
        </button>

        {/* Account information */}
        <div className="px-2 py-2 flex items-center gap-2">

          {/* Clickable user profile */}
          <NavLink
            to="/profile"
            title="View your profile"
            className={({ isActive }) =>
              `flex flex-1 min-w-0 items-center gap-3 rounded-xl p-1.5 transition ${
                isActive
                  ? "bg-brand-500/10"
                  : "hover:bg-[var(--surface-hover)]"
              }`
            }
          >
            <div
              className={`w-9 h-9 shrink-0 rounded-full text-white font-semibold flex items-center justify-center shadow-md ${
                avatarColor
                  ? ""
                  : "bg-gradient-to-br from-brand-500 to-brand-700 shadow-brand-500/30"
              }`}
              style={
                avatarColor
                  ? { backgroundColor: avatarColor }
                  : undefined
              }
            >
              {avatarInitial}
            </div>

            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">
                {user?.name}
              </div>

              <div className="text-xs text-faint truncate">
                {user?.email}
              </div>
            </div>
          </NavLink>

          {/* Logout */}
          <button
            type="button"
            onClick={logout}
            title="Log out"
            aria-label="Log out"
            className="p-2 shrink-0 rounded-lg text-soft hover:bg-[var(--surface-hover)]"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>

      {/* Existing settings modal */}
      <Modal
        open={settingsOpen}
        onClose={() => {
          if (!saving) {
            setSettingsOpen(false);
          }
        }}
        title="Settings"
      >
        <div className="space-y-4">

          {/* Display name */}
          <div>
            <label
              className="label"
              htmlFor="settings-display-name"
            >
              Display name
            </label>

            <input
              id="settings-display-name"
              className="input"
              value={name}
              maxLength={80}
              disabled={saving}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
            />
          </div>

          {/* Morning motivation */}
          <label className="flex items-start gap-3 p-3 rounded-xl glass cursor-pointer hover:bg-[var(--surface-hover)]">
            <input
              type="checkbox"
              checked={morning}
              disabled={saving}
              onChange={(e) =>
                setMorning(e.target.checked)
              }
              className="mt-1 accent-brand-600"
            />

            <div>
              <div className="text-sm font-medium">
                Morning motivation
              </div>

              <div className="text-xs text-faint">
                Show a short personalised AI message
                every morning on the dashboard.
              </div>
            </div>
          </label>

          {/* Full profile shortcut */}
          <NavLink
            to="/profile"
            onClick={(event) => {
              if (saving) {
                event.preventDefault();
                return;
              }

              setSettingsOpen(false);
            }}
            className="flex items-center gap-3 p-3 rounded-xl glass hover:bg-[var(--surface-hover)] transition"
          >
            <UserCircle
              size={20}
              className="text-brand-500 shrink-0"
            />

            <div>
              <div className="text-sm font-medium">
                Manage full profile
              </div>

              <div className="text-xs text-faint">
                Edit username, bio, avatar, timezone
                and password.
              </div>
            </div>
          </NavLink>

          {/* Error feedback */}
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500"
            >
              {error}
            </div>
          )}

          {/* Settings actions */}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              className="btn-secondary"
              disabled={saving}
              onClick={() => setSettingsOpen(false)}
            >
              Cancel
            </button>

            <button
              type="button"
              className="btn-primary"
              onClick={save}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </Modal>
    </aside>
  );
}
