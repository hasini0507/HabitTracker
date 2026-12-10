import { useEffect, useRef, useState } from "react";
import { Plus, Check, Loader2, ListPlus, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { getExistingHabits, importRecommendedHabits, habitNameKey } from "../api/planHabitApi.js";
export default function RecommendedHabits({ habits = [], disabled = false }) {
  const [existingNames, setExistingNames] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const busyRef = useRef(false);
  useEffect(() => {
    let active = true;
    async function loadHabits() {
      setLoading(true);
      try { const existing = await getExistingHabits(); if (active) setExistingNames(new Set(existing.map(h => habitNameKey(h.name)))); }
      catch { if (active) setError("Unable to check your existing habits."); }
      finally { if (active) setLoading(false); }
    }
    if (habits.length) loadHabits(); else setLoading(false);
    return () => { active = false; };
  }, [habits]);
  async function addHabits(items, action) {
    if (busyRef.current || disabled) return;
    busyRef.current = true; setBusy(action); setMessage(""); setError("");
    try {
      const result = await importRecommendedHabits(items);
      setExistingNames(previous => { const next = new Set(previous); [...result.added.map(h => h.name), ...result.skipped].forEach(name => next.add(habitNameKey(name))); return next; });
      setMessage(`${result.added.length} habit(s) added. ${result.skipped.length} already exist.`);
      if (result.failed.length) setError(result.failed.map(item => `${item.name}: ${item.message}`).join(" "));
    } catch (err) { setError(err.response?.data?.message || "Unable to import habits."); }
    finally { busyRef.current = false; setBusy(null); }
  }
  if (!habits.length) return null;
  const pendingHabits = habits.filter(h => !existingNames.has(habitNameKey(h.name)));
  return <div className="min-w-0 rounded-2xl border border-orange-500/20 p-3 md:p-4 space-y-3 md:space-y-4 [overflow-wrap:anywhere]">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Recommended Habits</h3><p className="text-xs text-muted">Turn your AI plan into trackable habits.</p></div><span className="text-xs text-orange-500">{habits.length - pendingHabits.length}/{habits.length} added</span></div>
    {message && <div role="status" className="rounded-lg bg-emerald-500/10 text-emerald-500 p-3 text-sm">{message}</div>}
    {error && <div role="alert" className="rounded-lg bg-rose-500/10 text-rose-500 p-3 text-sm">{error}</div>}
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{habits.map(habit => {
      const key = habitNameKey(habit.name), isAdded = existingNames.has(key);
      return <div key={key} className="glass min-w-0 rounded-xl p-3 md:p-4 space-y-3">
        <div className="flex items-start gap-2 md:gap-3"><div className="w-9 h-9 md:w-11 md:h-11 rounded-xl flex items-center justify-center text-xl shrink-0" style={{ backgroundColor: `${habit.color || "#f97316"}22` }}>{habit.icon || "🎯"}</div><div className="min-w-0"><h4 className="text-sm md:text-base font-medium">{habit.name}</h4><p className="text-xs text-muted">{habit.category}{" · "}{habit.frequency === "daily" ? "Daily" : `${habit.targetDays} days/week`}</p></div></div>
        <p className="text-sm text-muted">{habit.description}</p>
        <button type="button" disabled={loading || disabled || busy !== null || isAdded} onClick={() => addHabits([habit], key)} className={`w-full flex items-center justify-center gap-2 rounded-lg min-h-[44px] px-2 py-2 text-[13px] md:text-sm transition ${isAdded ? "bg-emerald-500/10 text-emerald-500" : "bg-orange-500/10 text-orange-500 hover:bg-orange-500/20"}`}>
          {busy === key ? <Loader2 size={16} className="animate-spin shrink-0" /> : isAdded ? <Check size={16} /> : <Plus size={16} />}{isAdded ? "Already in My Habits" : busy === key ? "Adding..." : "Add to My Habits"}
        </button>
      </div>;
    })}</div>
    <button type="button" disabled={loading || disabled || busy !== null || !pendingHabits.length} onClick={() => addHabits(pendingHabits, "all")} className="btn-primary w-full min-h-[44px] flex items-center justify-center gap-2 disabled:opacity-50">{busy === "all" ? <Loader2 size={18} className="animate-spin" /> : <ListPlus size={18} />}{busy === "all" ? "Adding habits..." : !pendingHabits.length ? "All Habits Added" : `Add All Habits (${pendingHabits.length})`}</button>
    <Link to="/habits" className="flex min-h-[44px] items-center justify-center gap-2 text-sm text-orange-500">View My Habits <ArrowRight size={16} /></Link>
  </div>;
}
