import { useRef, useState } from "react";

import {
  Target,
  Loader2,
  CheckCircle2,
} from "lucide-react";

import {
  activateGoal,
} from "../api/goalApi.js";

export default function StartGoalButton({
  historyId,
  habits = [],
  disabled = false,
  onStarted,
}) {
  const [loading, setLoading] = useState(false);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState("");

  const busyRef = useRef(false);

  async function startGoal() {
    if (
      busyRef.current ||
      disabled ||
      started
    ) return;

    const confirmed = window.confirm(
      "Start this goal? Missing recommended habits will be added to My Habits, and existing matching habits will be linked."
    );

    if (!confirmed) return;

    busyRef.current = true;

    setLoading(true);
    setError("");

    try {
      const data = await activateGoal(historyId);

      setStarted(true);

      onStarted?.(data);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to start goal."
      );

    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }

  if (!historyId || !habits.length) {
    return null;
  }

  return (
    <div className="space-y-2">

      <button
        type="button"
        disabled={
          disabled ||
          loading ||
          started
        }
        onClick={startGoal}
        className={`w-full rounded-xl p-3 flex items-center justify-center gap-2 font-medium transition ${
          started
            ? "bg-emerald-500/10 text-emerald-500"
            : "bg-orange-500 hover:bg-orange-600 text-white"
        }`}
      >
        {loading ? (
          <Loader2
            size={18}
            className="animate-spin"
          />
        ) : started ? (
          <CheckCircle2 size={18} />
        ) : (
          <Target size={18} />
        )}

        {loading
          ? "Starting Goal..."
          : started
          ? "Goal Activated"
          : "Start My Goal"}
      </button>

      <p className="text-xs text-muted text-center">
        Link recommended habits and track your
        progress automatically.
      </p>

      {error && (
        <p
          role="alert"
          className="text-sm text-rose-500"
        >
          {error}
        </p>
      )}

    </div>
  );
}