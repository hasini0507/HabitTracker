import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Plus,
  Check,
  Loader2,
  ListPlus,
  ArrowRight,
} from "lucide-react";

import { Link } from "react-router-dom";

import {
  getExistingHabits,
  importRecommendedHabits,
  habitNameKey,
} from "../api/planHabitApi.js";

export default function RecommendedHabits({
  habits = [],
  disabled = false,
}) {
  const [existingNames, setExistingNames] =
    useState(new Set());

  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(null);

  const [message, setMessage] = useState("");

  const [error, setError] = useState("");

  const busyRef = useRef(false);

  useEffect(() => {
    let active = true;

    async function loadHabits() {
      try {
        const existing = await getExistingHabits();

        if (active) {
          setExistingNames(
            new Set(
              existing.map((habit) =>
                habitNameKey(habit.name)
              )
            )
          );
        }
      } catch {
        if (active) {
          setError(
            "Unable to check your existing habits."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (habits.length) {
      loadHabits();
    } else {
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [habits]);

  async function addHabits(items, action) {
    if (busyRef.current || disabled) return;

    busyRef.current = true;

    setBusy(action);
    setMessage("");
    setError("");

    try {
      const result =
        await importRecommendedHabits(items);

      const addedNames = result.added.map(
        (habit) => habit.name
      );

      setExistingNames((previous) => {
        const next = new Set(previous);

        [...addedNames, ...result.skipped].forEach(
          (name) => next.add(habitNameKey(name))
        );

        return next;
      });

      setMessage(
        `${result.added.length} habit(s) added. ` +
        `${result.skipped.length} already exist.`
      );

      if (result.failed.length) {
        setError(
          result.failed
            .map(
              (item) =>
                `${item.name}: ${item.message}`
            )
            .join(" ")
        );
      }

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to import habits."
      );

    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  if (!habits.length) return null;

  const pendingHabits = habits.filter(
    (habit) =>
      !existingNames.has(habitNameKey(habit.name))
  );

  return (
    <div className="rounded-2xl border border-orange-500/20 p-4 space-y-4">

      {/* Header */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>
          <h3 className="font-semibold">
            Recommended Habits
          </h3>

          <p className="text-xs text-muted">
            Turn your AI plan into trackable habits.
          </p>
        </div>

        <span className="text-xs text-orange-500">
          {habits.length - pendingHabits.length}
          /{habits.length} added
        </span>

      </div>

      {/* Status */}

      {message && (
        <div
          role="status"
          className="rounded-lg bg-emerald-500/10 text-emerald-500 p-3 text-sm"
        >
          {message}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg bg-rose-500/10 text-rose-500 p-3 text-sm"
        >
          {error}
        </div>
      )}

      {/* Habit cards */}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">

        {habits.map((habit) => {
          const key = habitNameKey(habit.name);

          const isAdded = existingNames.has(key);

          return (
            <div
              key={key}
              className="glass rounded-xl p-4 space-y-3"
            >
              <div className="flex items-start gap-3">

                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0"
                  style={{
                    backgroundColor:
                      `${habit.color || "#f97316"}22`,
                  }}
                >
                  {habit.icon || "🎯"}
                </div>

                <div className="min-w-0">
                  <h4 className="font-medium break-words">
                    {habit.name}
                  </h4>

                  <p className="text-xs text-muted">
                    {habit.category}
                    {" · "}
                    {habit.frequency === "daily"
                      ? "Daily"
                      : `${habit.targetDays} days/week`}
                  </p>
                </div>

              </div>

              <p className="text-sm text-muted">
                {habit.description}
              </p>

              <button
                type="button"
                disabled={
                  loading ||
                  disabled ||
                  busy !== null ||
                  isAdded
                }
                onClick={() =>
                  addHabits([habit], key)
                }
                className={`w-full flex items-center justify-center gap-2 rounded-lg py-2 text-sm transition ${
                  isAdded
                    ? "bg-emerald-500/10 text-emerald-500"
                    : "bg-orange-500/10 text-orange-500 hover:bg-orange-500/20"
                }`}
              >
                {busy === key ? (
                  <Loader2
                    size={16}
                    className="animate-spin"
                  />
                ) : isAdded ? (
                  <Check size={16} />
                ) : (
                  <Plus size={16} />
                )}

                {isAdded
                  ? "Already in My Habits"
                  : busy === key
                  ? "Adding..."
                  : "Add to My Habits"}
              </button>

            </div>
          );
        })}

      </div>

      {/* Add all */}

      <button
        type="button"
        disabled={
          loading ||
          disabled ||
          busy !== null ||
          !pendingHabits.length
        }
        onClick={() =>
          addHabits(pendingHabits, "all")
        }
        className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {busy === "all" ? (
          <Loader2
            size={18}
            className="animate-spin"
          />
        ) : (
          <ListPlus size={18} />
        )}

        {busy === "all"
          ? "Adding habits..."
          : !pendingHabits.length
          ? "All Habits Added"
          : `Add All Habits (${pendingHabits.length})`}
      </button>

      <Link
        to="/habits"
        className="flex items-center justify-center gap-2 text-sm text-orange-500"
      >
        View My Habits
        <ArrowRight size={16} />
      </Link>

    </div>
  );
}