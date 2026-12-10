import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";

import {
  Activity,
  Target,
  Flame,
  Trophy,
  Download,
  CalendarDays,
  RefreshCw,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  BarChart3,
} from "lucide-react";

import { getAnalytics } from "../api/analyticsApi.js";
import { exportAnalyticsCSV } from "../utils/analyticsExport.js";

import ActivityHeatmap from "../components/ActivityHeatmap.jsx";
import WeeklyBarChart from "../components/WeeklyBarChart.jsx";
import CategoryPieChart from "../components/CategoryPieChart.jsx";
import LoadingSpinner from "../components/LoadingSpinner.jsx";
import HabitIcon from "../components/HabitIcon.jsx";
import AIChat from "../components/AIChat.jsx";

const PERIODS = [
  { label: "7 Days", value: 7 },
  { label: "30 Days", value: 30 },
  { label: "90 Days", value: 90 },
  { label: "1 Year", value: 365 },
];

function SummaryCard({
  icon: Icon,
  label,
  value,
  description,
  color = "text-orange-500",
}) {
  return (
    <div className="card min-w-0 p-3 md:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] md:text-sm text-muted leading-tight">
          {label}
        </span>

        <Icon size={18} className={`${color} shrink-0`} />
      </div>

      <div className="text-xl md:text-3xl font-bold mt-2 md:mt-3">
        {value}
      </div>

      <div className="text-xs text-muted mt-1.5 md:mt-2 break-words">
        {description}
      </div>
    </div>
  );
}

function Comparison({ value }) {
  const positive = value >= 0;
  const Icon = positive ? TrendingUp : TrendingDown;

  return (
    <span
      className={`inline-flex items-start gap-1 ${
        positive
          ? "text-emerald-500"
          : "text-rose-500"
      }`}
    >
      <Icon size={14} className="shrink-0" />
      {positive ? "+" : ""}
      {value} pp vs previous period
    </span>
  );
}

export default function Stats() {
  const [analytics, setAnalytics] = useState(null);

  const [days, setDays] = useState(30);
  const [customMode, setCustomMode] = useState(false);

  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  const [customRange, setCustomRange] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateError, setDateError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [sortBy, setSortBy] = useState("completionRate");

  useEffect(() => {
    const controller = new AbortController();

    async function loadAnalytics() {
      setLoading(true);
      setError("");

      try {
        const data = await getAnalytics({
          days,
          ...(customRange || {}),
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setAnalytics(data);
        }
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err.response?.data?.message ||
          "Unable to load analytics."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadAnalytics();

    return () => controller.abort();
  }, [days, customRange, refreshKey]);

  const sortedHabits = useMemo(() => {
    return [...(analytics?.perHabit || [])].sort(
      (a, b) => b[sortBy] - a[sortBy]
    );
  }, [analytics, sortBy]);

  const weekly = useMemo(() => {
    return (analytics?.weeklyPerformance || []).map(
      (day) => ({
        label: day.day,
        count: day.completed,
      })
    );
  }, [analytics]);

  const categories = useMemo(() => {
    return (analytics?.categories || []).filter(
      (category) => category.value > 0
    );
  }, [analytics]);

  function selectPeriod(value) {
    setCustomMode(false);
    setCustomRange(null);
    setDateError("");
    setDays(value);
  }

  function applyCustomRange(event) {
    event.preventDefault();

    if (!start || !end || start > end) {
      setDateError("Please select a valid date range.");
      return;
    }

    setDateError("");
    setCustomRange({ start, end });
  }

  const summary = analytics?.summary;
  const comparison = analytics?.comparison;

  return (
    <div className="w-full min-w-0 space-y-4 md:space-y-6 animate-fade-in">

      {/* Header */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
            Advanced Analytics
          </h1>

          <p className="text-sm text-muted mt-1">
            Understand your progress and build better habits.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex gap-2 w-full sm:w-auto">
          <button
            type="button"
            disabled={loading}
            onClick={() => setRefreshKey((key) => key + 1)}
            className="card min-h-[44px] px-3 py-2 flex items-center justify-center gap-2 text-sm"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            disabled={!analytics || loading || !!error}
            onClick={() => exportAnalyticsCSV(analytics)}
            className="btn-primary flex items-center gap-2"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Date filters */}

      <div className="card min-w-0 p-3 md:p-4 space-y-3 md:space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <CalendarDays size={18} className="text-orange-500" />

          {PERIODS.map((period) => (
            <button
              key={period.value}
              type="button"
              onClick={() => selectPeriod(period.value)}
              className={`min-h-[44px] px-3 md:px-4 py-2 rounded-lg text-xs md:text-sm transition ${
                !customMode && days === period.value
                  ? "bg-orange-500 text-white"
                  : "bg-gray-500/10 hover:bg-gray-500/20"
              }`}
            >
              {period.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setCustomMode(true);
              setStart(analytics?.period.start || "");
              setEnd(analytics?.period.end || "");
            }}
            className={`min-h-[44px] px-3 md:px-4 py-2 rounded-lg text-xs md:text-sm ${
              customMode
                ? "bg-orange-500 text-white"
                : "bg-gray-500/10"
            }`}
          >
            Custom
          </button>
        </div>

        {customMode && (
          <form
            onSubmit={applyCustomRange}
            className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-end gap-3 min-w-0"
          >
            <div className="min-w-0">
              <label className="label">Start date</label>
              <input
                type="date"
                className="input"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                required
              />
            </div>

            <div className="min-w-0">
              <label className="label">End date</label>
              <input
                type="date"
                className="input"
                value={end}
                min={start || undefined}
                onChange={(e) => setEnd(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn-primary">
              Apply
            </button>
          </form>
        )}

        {dateError && (
          <p className="text-sm text-rose-500">
            {dateError}
          </p>
        )}

        {analytics && !loading && !error && (
          <p className="text-xs text-muted">
            Showing {analytics.period.start} to{" "}
            {analytics.period.end} ·{" "}
            {analytics.period.days} days ·{" "}
            {analytics.period.timezone}
          </p>
        )}
      </div>

      {/* Error and loading */}

      {error && (
        <div className="card min-w-0 p-3 md:p-5 flex items-center gap-3 text-rose-500">
          <AlertCircle size={20} />
          <span className="text-sm">{error}</span>

          <button
            className="ml-auto underline text-sm"
            onClick={() => setRefreshKey((key) => key + 1)}
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <LoadingSpinner full />
      ) : !error && analytics && summary ? (
        <>
          {/* Summary cards */}

          <div className="grid grid-cols-2 xl:grid-cols-4 gap-2 md:gap-4 min-w-0">
            <SummaryCard
              icon={Target}
              label="Completion Rate"
              value={`${summary.completionRate}%`}
              description={
                <Comparison
                  value={comparison?.completionRateChange || 0}
                />
              }
              color="text-emerald-500"
            />

            <SummaryCard
              icon={CheckCircle2}
              label="Total Completions"
              value={summary.totalCompletions}
              description={`${summary.averageDailyCompletions} per day`}
            />

            <SummaryCard
              icon={Flame}
              label="Longest Streak"
              value={`${summary.longestStreak}d`}
              description={`${summary.currentStreak} day current best`}
            />

            <SummaryCard
              icon={Activity}
              label="Active Habits"
              value={summary.activeHabits}
              description={`${summary.perfectDays} perfect days`}
              color="text-violet-500"
            />
          </div>

          {/* Empty state */}

          {!analytics.perHabit.length ? (
            <div className="card p-6 md:p-10 text-center">
              <BarChart3
                size={44}
                className="mx-auto mb-4 text-orange-500"
              />

              <h2 className="font-semibold">
                No active habits yet
              </h2>

              <p className="text-sm text-muted mt-2">
                Create habits to unlock detailed analytics.
              </p>
            </div>
          ) : (
            <>
              {/* Daily performance */}

              <div className="card min-w-0 p-3 md:p-5">
                <h2 className="font-semibold">
                  Daily Activity
                </h2>

                <p className="text-xs text-muted mt-1 mb-5">
                  Habit completions across the selected period.
                </p>

                <div className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain">
                  <div
                    className="flex items-end gap-1 h-36 md:h-48"
                    style={{
                      minWidth: Math.max(
                        280,
                        analytics.daily.length * 9
                      ),
                    }}
                  >
                    {analytics.daily.map((day) => (
                      <div
                        key={day.date}
                        className="flex-1 min-w-0 h-full flex flex-col justify-end"
                        title={`${day.date}: ${day.completed} completions`}
                      >
                        <div
                          className="rounded-t-sm bg-orange-500 hover:bg-orange-400 transition-all"
                          style={{
                            height: `${day.completionRate}%`,
                            minHeight: day.completed ? 3 : 0,
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap justify-between gap-2 text-xs text-muted mt-3">
                  <span>
                    {format(
                      parseISO(analytics.period.start),
                      "MMM d, yyyy"
                    )}
                  </span>

                  <span>
                    {format(
                      parseISO(analytics.period.end),
                      "MMM d, yyyy"
                    )}
                  </span>
                </div>
              </div>

              {/* Heatmap */}

              <div className="min-w-0 max-w-full">
                <ActivityHeatmap data={analytics.heatmap} />
              </div>

              {/* Charts */}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-5 min-w-0">
                <WeeklyBarChart
                  data={weekly}
                  title="Completions by Weekday"
                />

                {categories.length ? (
                  <CategoryPieChart data={categories} />
                ) : (
                  <div className="card p-8 text-center">
                    <p className="text-muted text-sm">
                      No category activity in this period.
                    </p>
                  </div>
                )}
              </div>

              {/* Habit comparison */}

              <div className="card min-w-0 p-3 md:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div className="flex items-center gap-2">
                    <Trophy
                      size={20}
                      className="text-amber-500"
                    />

                    <h2 className="font-semibold">
                      Habit Comparison
                    </h2>
                  </div>

                  <select
                    className="input w-full sm:max-w-[190px]"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="completionRate">
                      Completion rate
                    </option>

                    <option value="completions">
                      Total completions
                    </option>

                    <option value="currentStreak">
                      Current streak
                    </option>

                    <option value="longestStreak">
                      Longest streak
                    </option>
                  </select>
                </div>

                <div className="space-y-5">
                  {sortedHabits.map((habit, index) => (
                    <div key={habit.habitId}>
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <div className="flex flex-1 items-center gap-2 md:gap-3 min-w-0">
                          <span className="text-xs text-muted">
                            #{index + 1}
                          </span>

                          <HabitIcon
                            icon={habit.icon}
                            size={24}
                            className="shrink-0"
                          />

                          <div className="min-w-0">
                            <div className="font-medium text-sm break-words">
                              {habit.name}
                            </div>

                            <div className="text-xs text-muted capitalize break-words">
                              {habit.category} · {habit.frequency}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-semibold text-sm">
                            {habit.completionRate}%
                          </div>

                          <div className="text-xs text-muted">
                            {habit.completions} / {habit.expected}
                          </div>
                        </div>
                      </div>

                      <div
                        className="h-2.5 rounded-full overflow-hidden"
                        style={{
                          background: "var(--chip-bg)",
                        }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${habit.completionRate}%`,
                            background:
                              habit.color || "#f97316",
                          }}
                        />
                      </div>

                      <div className="flex flex-wrap gap-2 md:gap-4 mt-2 text-xs text-muted">
                        <span className="flex items-center gap-1">
                          <Flame
                            size={13}
                            className="text-orange-500"
                          />
                          Current: {habit.currentStreak} days
                        </span>

                        <span className="flex items-center gap-1">
                          <Trophy
                            size={13}
                            className="text-amber-500"
                          />
                          Best: {habit.longestStreak} days
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </>
      ) : null}

      {/* Existing AI Chat */}

      <AIChat />
    </div>
  );
}