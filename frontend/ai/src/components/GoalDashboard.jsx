import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Target,
  CalendarDays,
  CheckCircle2,
  RefreshCw,
  Trash2,
  Loader2,
  Flag,
  XCircle,
} from "lucide-react";

import { Link } from "react-router-dom";
import GoalReview from "./GoalReview.jsx";

import {
  getGoals,
  updateGoalStatus,
  deleteGoal,
} from "../api/goalApi.js";

function ProgressBar({ value = 0 }) {
  const progress = Math.min(
    100,
    Math.max(0, Number(value) || 0)
  );

  return (
    <div
      className="h-2.5 rounded-full bg-gray-500/15 overflow-hidden"
      role="progressbar"
      aria-valuenow={progress}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Goal progress"
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-500"
        style={{
          width: `${progress}%`,
        }}
      />
    </div>
  );
}

export default function GoalDashboard() {
  const [goals, setGoals] = useState([]);
  const [filter, setFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const busyRef = useRef(false);

  async function loadGoals() {
    setLoading(true);
    setError("");

    try {
      const data = await getGoals();

      setGoals(data.goals || []);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load goals."
      );

    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGoals();
  }, []);

  async function changeStatus(id, status) {
    if (busyRef.current) return;

    if (
      !window.confirm(
        `Mark this goal as ${status}? Your habits will be preserved.`
      )
    ) return;

    busyRef.current = true;

    setBusy(true);
    setError("");

    try {
      await updateGoalStatus(id, status);

      await loadGoals();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to update goal."
      );

    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function removeGoal(id) {
    if (busyRef.current) return;

    if (
      !window.confirm(
        "Delete this goal? Your habits and completion records will remain."
      )
    ) return;

    busyRef.current = true;

    setBusy(true);
    setError("");

    try {
      await deleteGoal(id);

      await loadGoals();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to delete goal."
      );

    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const visibleGoals =
    filter === "all"
      ? goals
      : goals.filter(
          (goal) => goal.status === filter
        );

  return (
    <div className="min-w-0 space-y-4 md:space-y-5">

      {/* Header */}

      <div className="flex items-center justify-between gap-2">

        <div>
          <h3 className="text-lg font-semibold">
            My Goals
          </h3>

          <p className="text-sm text-muted">
            Track your progress toward your goals.
          </p>
        </div>

        <button
          type="button"
          disabled={loading || busy}
          onClick={loadGoals}
          aria-label="Refresh goals"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 p-2 rounded-lg bg-orange-500/10 text-orange-500"
        >
          <RefreshCw
            size={18}
            className={
              loading ? "animate-spin" : ""
            }
          />
        </button>

      </div>

      {/* Summary */}

      <div className="grid grid-cols-3 gap-1.5 md:gap-3">

        {[
          ["Active", "active"],
          ["Completed", "completed"],
          ["Abandoned", "abandoned"],
        ].map(([label, status]) => (
          <div
            key={status}
            className="glass min-w-0 rounded-xl p-1.5 md:p-3 text-center break-words"
          >
            <p className="text-lg md:text-2xl font-bold text-orange-500">
              {
                goals.filter(
                  (goal) => goal.status === status
                ).length
              }
            </p>

            <p className="text-xs text-muted">
              {label}
            </p>
          </div>
        ))}

      </div>

      {/* Filters */}

      <div className="flex flex-wrap gap-2">

        {[
          "all",
          "active",
          "completed",
          "abandoned",
        ].map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`px-3 py-2 min-h-[44px] rounded-lg text-sm capitalize ${
              filter === status
                ? "bg-orange-500 text-white"
                : "bg-gray-500/10"
            }`}
          >
            {status}
          </button>
        ))}

      </div>

      {error && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-500/10 text-rose-500 text-sm"
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="flex justify-center py-8">
          <Loader2
            className="animate-spin text-orange-500"
            size={24}
          />
        </div>
      )}

      {!loading && !visibleGoals.length && (
        <div className="glass rounded-xl p-8 text-center">

          <Target
            size={40}
            className="mx-auto text-orange-500 mb-3"
          />

          <h4 className="font-semibold">
            No goals found
          </h4>

          <p className="text-sm text-muted mt-2">
            Generate a habit plan and select
            Start My Goal to begin tracking.
          </p>

        </div>
      )}

      {/* Goal cards */}

      {!loading &&
        visibleGoals.map((goal) => {
          const progress = goal.progress || {};

          return (
            <div
              key={goal._id}
              className="glass min-w-0 rounded-2xl p-3 md:p-5 min-w-0 space-y-4 md:space-y-5"
            >

              {/* Goal title */}

              <div className="flex flex-wrap items-start justify-between gap-2">

                <div className="min-w-0 flex-1">
                  <h3 className="text-base md:text-lg font-semibold [overflow-wrap:anywhere]">
                    {goal.goal}
                  </h3>

                  <p className="text-xs text-muted capitalize mt-1">
                    {goal.duration} days
                    {" · "}
                    {goal.experienceLevel}
                    {" · "}
                    {goal.availableMinutes} min/day
                    {" · "}
                    {goal.difficulty}
                  </p>
                </div>

                <span
                  className={`px-3 py-1 rounded-full text-xs capitalize ${
                    goal.status === "completed"
                      ? "bg-emerald-500/10 text-emerald-500"
                      : goal.status === "abandoned"
                      ? "bg-rose-500/10 text-rose-500"
                      : "bg-orange-500/10 text-orange-500"
                  }`}
                >
                  {goal.status}
                </span>

              </div>

              {/* Overall progress */}

              <div className="space-y-2">

                <div className="flex items-center justify-between">

                  <span className="text-sm font-medium">
                    Habit Plan Progress
                  </span>

                  <span className="text-lg md:text-2xl font-bold text-orange-500">
                    {progress.progress || 0}%
                  </span>

                </div>

                <ProgressBar
                  value={progress.progress}
                />

                <p className="text-xs text-muted">
                  {progress.totalCompleted || 0}
                  {" / "}
                  {progress.totalTarget || 0}
                  {" planned completions"}
                </p>

              </div>

              {/* Statistics */}

              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">

                {[
                  [
                    "Days elapsed",
                    progress.elapsedDays || 0,
                  ],
                  [
                    "Days remaining",
                    progress.remainingDays || 0,
                  ],
                  [
                    "Consistency",
                    `${progress.consistency || 0}%`,
                  ],
                  [
                    "Linked habits",
                    progress.totalHabits || 0,
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="bg-gray-500/5 min-w-0 rounded-xl p-2 md:p-3"
                  >
                    <p className="text-xl font-semibold">
                      {value}
                    </p>

                    <p className="text-xs text-muted">
                      {label}
                    </p>
                  </div>
                ))}

              </div>

              {/* Dates */}

              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <CalendarDays size={16} />

                {goal.startDate}
                {" — "}
                {goal.endDate}
              </div>

              {progress.periodEnded &&
                goal.status === "active" && (
                  <p className="text-sm text-orange-500">
                    Your plan period has ended.
                    Review your results and update
                    the goal status.
                  </p>
                )}

              {/* Individual habit progress */}

              <div className="space-y-4">

                <h4 className="font-medium">
                  Habit Progress
                </h4>

                {(progress.habits || []).map(
                  (habit) => (
                    <div
                      key={habit.habitId}
                      className="space-y-2"
                    >

                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm [overflow-wrap:anywhere]">

                        <span>
                          {habit.name}
                        </span>

                        <span className="text-muted">
                          {habit.completed}
                          {" / "}
                          {habit.target}
                        </span>

                      </div>

                      <ProgressBar
                        value={habit.progress}
                      />

                      <p className="text-xs text-muted">
                        {habit.frequency === "daily"
                          ? "Daily"
                          : `${habit.targetDays} days/week`}
                      </p>

                      {habit.isDeleted && (
                        <p className="text-xs text-rose-500">
                          Habit has been deleted.
                        </p>
                      )}

                      {habit.isArchived && (
                        <p className="text-xs text-orange-500">
                          Habit is archived.
                        </p>
                      )}

                    </div>
                  )
                )}

              </div>

              {/* AI Goal Performance Review */}

<GoalReview goalId={goal._id} />

              {/* Actions */}

              <div className="flex flex-wrap gap-2">

                <Link
                  to="/habits"
                  className="btn-primary flex items-center gap-2 text-sm"
                >
                  <CheckCircle2 size={16} />
                  Track Habits
                </Link>

                {goal.status === "active" && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        changeStatus(
                          goal._id,
                          "completed"
                        )
                      }
                      className="flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-lg bg-emerald-500/10 text-emerald-500 text-sm"
                    >
                      <Flag size={16} />
                      Mark Completed
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        changeStatus(
                          goal._id,
                          "abandoned"
                        )
                      }
                      className="flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-lg bg-gray-500/10 text-sm"
                    >
                      <XCircle size={16} />
                      Abandon
                    </button>
                  </>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    removeGoal(goal._id)
                  }
                  className="flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-lg bg-rose-500/10 text-rose-500 text-sm"
                >
                  <Trash2 size={16} />
                  Delete
                </button>

              </div>

            </div>
          );
        })}

    </div>
  );
}