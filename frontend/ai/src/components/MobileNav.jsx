import { NavLink } from "react-router-dom";
import { LayoutDashboard, ListChecks, CalendarDays, Brain, BarChart3, Users, Sparkles, LogOut, Sun, Moon, Trophy } from "lucide-react";
import NotificationBell from "./NotificationBell.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";

const nav = [
  ["/dashboard", "Home", LayoutDashboard],
  ["/habits", "Habits", ListChecks],
  ["/weekly", "Weekly", CalendarDays],
  ["/insights", "Insights", Brain],
  ["/stats", "Stats", BarChart3],
  ["/friends", "Friends", Users],
];
const control = "w-[44px] h-[44px] shrink-0 flex items-center justify-center rounded-lg text-soft";

export default function MobileNav() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const avatarColor = typeof user?.avatarColor === "string" && /^#[0-9a-fA-F]{6}$/.test(user.avatarColor) ? user.avatarColor : null;
  const avatarInitial = user?.avatar || user?.name?.charAt(0).toUpperCase() || "U";
  return (
    <>
      <header className="app-mobile-header sticky top-0 z-40 glass border-b divider w-full min-w-0 px-2 py-2 flex items-center justify-between gap-1">
        <NavLink to="/dashboard" aria-label="AI Habit Tracker home" className="flex min-w-0 items-center gap-1.5">
          <div className="w-8 h-8 shrink-0 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center"><Sparkles size={16} /></div>
          <span className="hidden min-[380px]:block font-semibold text-xs leading-tight">AI Habit<span className="block">Tracker</span></span>
        </NavLink>
        <div className="flex shrink-0 items-center">
          <button type="button" onClick={toggle} className={control} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>{theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}</button>
          <NavLink to="/achievements" aria-label="Achievements" className={({isActive}) => `${control} ${isActive ? "bg-amber-500/10 text-amber-500" : ""}`}><Trophy size={18} /></NavLink>
          <NotificationBell size={19} placement="bottom-right" />
          <NavLink to="/profile" aria-label="My profile" className={control}><div className={`w-8 h-8 rounded-full text-white text-xs font-semibold flex items-center justify-center ${avatarColor ? "" : "bg-gradient-to-br from-brand-500 to-brand-700"}`} style={avatarColor ? {backgroundColor: avatarColor} : undefined}>{avatarInitial}</div></NavLink>
          <button type="button" onClick={logout} aria-label="Log out" className={control}><LogOut size={17} /></button>
        </div>
      </header>
      <nav aria-label="Mobile navigation" className="app-mobile-nav fixed bottom-0 inset-x-0 z-30 glass border-t divider w-full max-w-full grid grid-cols-6 gap-0.5 px-1 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {nav.map(([to, label, Icon]) => <NavLink key={to} to={to} className={({isActive}) => `flex min-w-0 min-h-[48px] flex-col items-center justify-center gap-1 px-0.5 py-1.5 rounded-lg text-[10px] font-medium transition ${isActive ? "bg-brand-500/10 text-brand-700 dark:text-brand-300" : "text-faint"}`}><Icon size={18} className="shrink-0" /><span className="w-full text-center truncate">{label}</span></NavLink>)}
      </nav>
    </>
  );
}
