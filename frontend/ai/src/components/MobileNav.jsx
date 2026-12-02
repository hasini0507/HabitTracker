import { NavLink } from "react-router-dom";

import {
  LayoutDashboard,
  ListChecks,
  CalendarDays,
  Brain,
  BarChart3,
  Users,
  Sparkles,
  LogOut,
  Sun,
  Moon,
  Trophy,
} from "lucide-react";

import NotificationBell from "./NotificationBell.jsx";

import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";

const nav = [
  {
    to: "/dashboard",
    label: "Home",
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
    label: "Stats",
    icon: BarChart3,
  },
  {
    to: "/friends",
    label: "Friends",
    icon: Users,
  },
];

export default function MobileNav() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();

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
    <>
      {/* Mobile top header */}
      <header className="md:hidden sticky top-0 z-40 glass border-b divider px-3 py-3 flex items-center justify-between gap-2">

        {/* Application logo */}
        <div className="flex min-w-0 items-center gap-2">
          <div className="w-8 h-8 shrink-0 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-md shadow-brand-500/30">
            <Sparkles size={16} />
          </div>

          <div className="font-semibold truncate text-sm sm:text-base">
            AI Habit Tracker
          </div>
        </div>

        {/* Header controls */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">

          {/* Theme toggle */}
          <button
            type="button"
            onClick={toggle}
            className="p-2 rounded-lg text-soft hover:bg-[var(--surface-hover)] transition"
            aria-label={
              theme === "dark"
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
          >
            {theme === "dark" ? (
              <Sun size={18} />
            ) : (
              <Moon size={18} />
            )}
          </button>

          {/* Achievements */}
          <NavLink
            to="/achievements"
            title="Achievements"
            aria-label="Open achievements"
            className={({ isActive }) =>
              `p-2 rounded-lg transition ${
                isActive
                  ? "bg-amber-500/10 text-amber-500 ring-1 ring-amber-500/30"
                  : "text-soft hover:text-amber-500 hover:bg-[var(--surface-hover)]"
              }`
            }
          >
            <Trophy size={20} />
          </NavLink>

          {/* Notification Center */}
          <NotificationBell
            size={22}
            placement="bottom-right"
          />

          {/* Clickable profile avatar */}
          <NavLink
            to="/profile"
            title="My Profile"
            aria-label="Open my profile"
            className={({ isActive }) =>
              `flex items-center gap-2 rounded-xl p-1.5 transition ${
                isActive
                  ? "bg-brand-500/10 ring-1 ring-brand-500/30"
                  : "hover:bg-[var(--surface-hover)]"
              }`
            }
          >
            <div
              className={`w-8 h-8 shrink-0 rounded-full text-white text-sm font-semibold flex items-center justify-center ${
                avatarColor
                  ? ""
                  : "bg-gradient-to-br from-brand-500 to-brand-700"
              }`}
              style={
                avatarColor
                  ? { backgroundColor: avatarColor }
                  : undefined
              }
            >
              {avatarInitial}
            </div>

            <span className="hidden sm:block text-xs font-medium">
              Profile
            </span>
          </NavLink>

          {/* Logout button */}
          <button
            type="button"
            onClick={logout}
            title="Log out"
            aria-label="Log out"
            className="p-2 rounded-lg text-soft hover:bg-[var(--surface-hover)] transition"
          >
            <LogOut size={18} />
          </button>

        </div>
      </header>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 glass border-t divider grid grid-cols-6 gap-0.5 px-1 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {nav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 rounded-lg text-[10px] sm:text-xs font-medium transition ${
                isActive
                  ? "bg-brand-500/10 text-brand-700 dark:text-brand-300"
                  : "text-faint hover:bg-[var(--surface-hover)]"
              }`
            }
          >
            <Icon size={19} className="shrink-0" />

            <span className="w-full truncate text-center">
              {label}
            </span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}