import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Sparkles,
  Loader2,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  History,
  AlertCircle,
} from "lucide-react";

import Markdown from "./Markdown.jsx";

import {
  reviewGoal,
  getGoalReviews,
} from "../api/goalApi.js";

export default function GoalReview({ goalId }) {
  const [review, setReview] = useState(null);

  const [history, setHistory] = useState([]);

  const [loading, setLoading] = useState(false);

  const [historyLoading, setHistoryLoading] =
    useState(true);

  const [expanded, setExpanded] = useState(true);

  const [showHistory, setShowHistory] =
    useState(false);

  const [error, setError] = useState("");

  const busyRef = useRef(false);

  // ======================================
  // LOAD SAVED REVIEWS
  // ======================================

  useEffect(() => {
    let active = true;

    setHistoryLoading(true);
    setReview(null);
    setHistory([]);
    setError("");

    async function loadHistory() {
      try {
        const data = await getGoalReviews(goalId);

        if (!active) return;

        const reviews = data.reviews || [];

        setHistory(reviews);

        setReview(reviews[0] || null);

      } catch {
        if (active) {
          setError(
            "Unable to load saved reviews."
          );
        }

      } finally {
        if (active) {
          setHistoryLoading(false);
        }
      }
    }

    loadHistory();

    return () => {
      active = false;
    };

  }, [goalId]);

  // ======================================
  // GENERATE OR REUSE REVIEW
  // ======================================

  async function generateReview(force = false) {
    if (busyRef.current) return;

    busyRef.current = true;

    setLoading(true);
    setError("");
    setExpanded(true);

    try {
      const data = await reviewGoal(
        goalId,
        force
      );

      setReview(data);

      setHistory((previous) =>
        [
          data,

          ...previous.filter(
            (item) => item._id !== data._id
          ),
        ].slice(0, 20)
      );

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to generate review."
      );

    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-orange-500/20 p-4 space-y-4">

      {/* Header */}

      <div className="flex items-center justify-between gap-3">

        <div className="flex items-center gap-3">

          <div className="p-3 rounded-xl bg-orange-500/10">

            <Sparkles
              size={22}
              className="text-orange-500"
            />

          </div>

          <div>

            <h4 className="font-semibold">
              AI Performance Review
            </h4>

            <p className="text-xs text-muted">
              Personalized feedback on your progress
            </p>

          </div>

        </div>

        {review && (
          <button
            type="button"
            aria-label="Toggle review"
            aria-expanded={expanded}
            onClick={() =>
              setExpanded(!expanded)
            }
            className="p-2"
          >

            {expanded
              ? <ChevronUp size={18} />
              : <ChevronDown size={18} />}

          </button>
        )}

      </div>

      {/* Actions */}

      <div className="flex flex-wrap gap-2">

        <button
          type="button"
          disabled={loading || historyLoading}
          onClick={() => generateReview(false)}
          className="btn-primary flex-1 flex items-center justify-center gap-2"
        >

          {loading ? (
            <Loader2
              size={18}
              className="animate-spin"
            />
          ) : (
            <Sparkles size={18} />
          )}

          {loading
            ? "Analyzing..."
            : review
            ? "Update Review"
            : "Generate AI Review"}

        </button>

        {review && (
          <button
            type="button"
            disabled={loading}
            onClick={() => generateReview(true)}
            className="btn-secondary flex items-center gap-2"
          >

            <RefreshCw size={16} />

            Regenerate

          </button>
        )}

        <button
          type="button"
          disabled={historyLoading}
          onClick={() =>
            setShowHistory(!showHistory)
          }
          className="btn-secondary flex items-center gap-2"
        >

          <History size={16} />

          History ({history.length})

        </button>

      </div>

      {/* Loading */}

      {historyLoading && (
        <div className="flex items-center gap-2 text-sm text-muted">

          <Loader2
            size={16}
            className="animate-spin"
          />

          Loading saved reviews...

        </div>
      )}

      {/* Error */}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl bg-rose-500/10 text-rose-500 p-3 text-sm"
        >

          <AlertCircle size={18} />

          {error}

        </div>
      )}

      {/* Review History */}

      {showHistory && (
        <div className="glass rounded-xl p-3 space-y-2 max-h-64 overflow-y-auto">

          <h4 className="text-sm font-semibold">
            Review History
          </h4>

          {!history.length && (
            <p className="text-sm text-muted">
              No saved reviews yet.
            </p>
          )}

          {history.map((item) => (
            <button
              key={item._id}
              type="button"
              onClick={() => {
                setReview(item);
                setExpanded(true);
              }}
              className={`w-full text-left rounded-xl p-3 transition ${
                review?._id === item._id
                  ? "bg-orange-500/10 border border-orange-500/30"
                  : "bg-gray-500/5 hover:bg-gray-500/10"
              }`}
            >

              <div className="flex items-center justify-between gap-2">

                <span className="text-sm font-medium">

                  {new Date(
                    item.generatedAt
                  ).toLocaleString()}

                </span>

                <span className="text-xs text-orange-500">

                  {item.progress?.progress || 0}%

                </span>

              </div>

              <p className="text-xs text-muted mt-1">

                {item.source === "ai"
                  ? "AI Generated"
                  : "Offline Review"}

              </p>

            </button>
          ))}

        </div>
      )}

      {/* Review Content */}

      {review && expanded && (
        <div className="glass rounded-xl p-4 space-y-4">

          <div className="flex flex-wrap items-center justify-between gap-2">

            <span
              className={`px-3 py-1 rounded-full text-xs ${
                review.source === "ai"
                  ? "bg-emerald-500/10 text-emerald-500"
                  : "bg-orange-500/10 text-orange-500"
              }`}
            >

              {review.source === "ai"
                ? "AI Generated"
                : "Offline Review"}

            </span>

            <span className="text-xs text-muted">

              {new Date(
                review.generatedAt
              ).toLocaleString()}

            </span>

          </div>

          {review.cached && (
            <p className="text-xs text-emerald-500">
              Your progress is unchanged.
              Existing AI review reused.
            </p>
          )}

          {review.source === "fallback" && (
            <p className="text-xs text-orange-500">
              AI is currently unavailable.
              This review uses your actual
              habit statistics.
            </p>
          )}

          <Markdown>
            {review.content}
          </Markdown>

        </div>
      )}

    </div>
  );
}