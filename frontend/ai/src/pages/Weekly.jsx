import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { format, addWeeks, isSameWeek } from "date-fns";
import api from "../api/axios.js";
import WeeklyGrid from "../components/WeeklyGrid.jsx";
import LoadingSpinner from "../components/LoadingSpinner.jsx";
import { weekKeysFor } from "../utils/dateHelpers.js";
import HabitIcon from "../components/HabitIcon.jsx";

export default function Weekly() {
  const [cursor, setCursor] = useState(new Date());
  const [habits, setHabits] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

  const days = useMemo(() => weekKeysFor(cursor), [cursor]);
  const isCurrentWeek = isSameWeek(cursor, new Date(), { weekStartsOn: 1 });

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const start = days[0].key;
        const end = days[days.length - 1].key;
        const [habitsRes, rangeRes] = await Promise.all([
          api.get("/habits"),
          api.get("/logs/range", { params: { start, end } }),
        ]);
        setHabits(habitsRes.data);
        setLogs(rangeRes.data);
      } finally {
        setLoading(false);
      }
    })();
  }, [days]);

  const logsByHabit = useMemo(() => {
    const out = {};
    for (const l of logs) {
      if (!out[l.habitId]) out[l.habitId] = [];
      out[l.habitId].push(l.completedDate);
    }
    return out;
  }, [logs]);

  const totalSlots = habits.length * 7;
  const totalDone = logs.length;
  const weekRate = totalSlots ? Math.round((totalDone / totalSlots) * 100) : 0;

  const dayTotals = days.map((d) => ({
    ...d,
    count: logs.filter((l) => l.completedDate === d.key).length,
  }));
  const bestDay = [...dayTotals].sort((a, b) => b.count - a.count)[0];

  const perHabitDone = habits
    .map((h) => ({
      h,
      count: (logsByHabit[h._id] || []).length,
    }))
    .sort((a, b) => b.count - a.count);
  const topHabit = perHabitDone[0];

  const toggle = async (habit, date, isDone) => {
    if (toggling) return;
    setToggling(true);
    try {
      if (isDone) {
        await api.delete("/logs", { data: { habitId: habit._id, date } });
        setLogs((items) => items.filter((item) => !(String(item.habitId) === String(habit._id) && item.completedDate === date)));
      } else {
        const res = await api.post("/logs", { habitId: habit._id, date });
        setLogs((items) => [...items, res.data]);
      }
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-4 md:space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
            Weekly overview
          </h1>
          <p className="text-sm text-muted mt-0.5">
            See every habit across all 7 days at a glance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button type="button" className="btn-secondary shrink-0 w-[44px] h-[44px] !px-0" onClick={() => setCursor((d) => addWeeks(d, -1))} disabled={toggling} aria-label="Previous week">
              <ChevronLeft size={18} />
            </button>
            <div className="flex flex-1 min-w-0 items-center justify-center gap-1.5 px-2 md:px-3.5 py-3 rounded-xl glass text-xs md:text-sm font-medium text-center">
              <CalendarDays size={14} className="text-muted shrink-0" />
              <span>{format(days[0].date, "MMM d")} — {format(days[6].date, "MMM d, yyyy")}</span>
            </div>
            <button type="button" className="btn-secondary shrink-0 w-[44px] h-[44px] !px-0" onClick={() => setCursor((d) => addWeeks(d, 1))} disabled={isCurrentWeek || toggling} aria-label="Next week">
              <ChevronRight size={18} />
            </button>
          </div>
          {!isCurrentWeek && (
            <button type="button" className="btn-secondary w-full sm:w-auto" disabled={toggling} onClick={() => setCursor(new Date())}>
              Today
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingSpinner full />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-3 min-w-0">
            <div className="card min-w-0 p-3 md:p-4">
              <div className="text-xs text-muted font-medium">Week rate</div>
              <div className="text-xl md:text-2xl font-semibold mt-1">
                {weekRate}%
              </div>
              <div className="text-xs text-muted mt-0.5">
                {totalDone} of {totalSlots}
              </div>
            </div>
            <div className="card min-w-0 p-3 md:p-4">
              <div className="text-xs text-muted font-medium">
                Total completions
              </div>
              <div className="text-xl md:text-2xl font-semibold mt-1">
                {totalDone}
              </div>
              <div className="text-xs text-muted mt-0.5">this week</div>
            </div>
            <div className="card min-w-0 p-3 md:p-4">
              <div className="text-xs text-muted font-medium">Best day</div>
              <div className="text-xl md:text-2xl font-semibold mt-1">
                {bestDay?.count ? bestDay.label : "—"}
              </div>
              <div className="text-xs text-muted mt-0.5">
                {bestDay?.count ? `${bestDay.count} habits done` : "no data"}
              </div>
            </div>
            <div className="card min-w-0 p-3 md:p-4">
              <div className="text-xs text-muted font-medium">
                Top habit
              </div>
              <div className="text-sm md:text-base font-semibold mt-1 break-words">
                {topHabit?.count ? (
                  <>
                    <HabitIcon icon={topHabit.h.icon} size={18} className="mr-1 inline-block align-middle" />
                    <span className="text-sm md:text-base font-medium align-middle">
                      {topHabit.h.name}
                    </span>
                  </>
                ) : (
                  "—"
                )}
              </div>
              <div className="text-xs text-muted mt-0.5">
                {topHabit?.count ? `${topHabit.count}/7 days` : "no data"}
              </div>
            </div>
          </div>

          {habits.length === 0 ? (
            <div className="card p-6 md:p-10 text-center">
              <div className="text-5xl mb-3">📅</div>
              <div className="font-medium">No habits yet</div>
              <div className="text-sm text-muted mt-1">
                Create a habit to start filling in your weekly grid.
              </div>
            </div>
          ) : (
            <WeeklyGrid
              habits={habits}
              logsByHabit={logsByHabit}
              days={days}
              onToggle={toggle}
            />
          )}
        </>
      )}
    </div>
  );
}
