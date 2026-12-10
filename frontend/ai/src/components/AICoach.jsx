import { useEffect, useRef, useState } from "react";

import {
  Sparkles,
  Target,
  MessageCircle,
  Bookmark,
  History,
  Trash2,
  Send,
  Loader2,
} from "lucide-react";

import Markdown from "./Markdown.jsx";
import RecommendedHabits from "./RecommendedHabits.jsx";
import StartGoalButton from "./StartGoalButton.jsx";
import GoalDashboard from "./GoalDashboard.jsx";

import {
  getPersonalCoaching,
  createHabitPlan,
  sendCoachMessage,
  getCoachHistory,
  saveCoachHistory,
  deleteCoachHistory,
} from "../api/coachApi.js";

const TABS = [
  { id: "coach", label: "Coaching", icon: Sparkles },
  { id: "plan", label: "Habit Plan", icon: Target },
  { id: "goals", label: "My Goals", icon: Target },
  { id: "chat", label: "Chat", icon: MessageCircle },
  { id: "history", label: "History", icon: History },
  { id: "saved", label: "Saved", icon: Bookmark },
];

export default function AICoach() {
  const [tab, setTab] = useState("coach");
  const [goal, setGoal] = useState("");
  const [duration, setDuration] = useState(7);

  // Goal personalization

  const [experienceLevel, setExperienceLevel] =
    useState("beginner");

  const [availableMinutes, setAvailableMinutes] =
    useState(30);

  const [difficulty, setDifficulty] =
    useState("moderate");

  const [question, setQuestion] = useState("");

  const [history, setHistory] = useState([]);
  const [result, setResult] = useState(null);

  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] =
    useState(true);

  const [error, setError] = useState("");

  const busyRef = useRef(false);

  // ==========================================
  // 1. LOAD HISTORY
  // ==========================================

  async function refreshHistory() {
    setHistoryLoading(true);

    try {
      const data = await getCoachHistory();

      setHistory(data.history || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load history."
      );
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    refreshHistory();
  }, []);

  // ==========================================
  // 2. HANDLE AI ACTIONS
  // ==========================================

async function runAction(action) {
  if (busyRef.current) return;

  busyRef.current = true;
  setLoading(true);
  setError("");

  try {
    await action();
    await refreshHistory();
  } catch (err) {
    console.error("[AI Coach Error]", {
      message: err.message,
      code: err.code,
      status: err.response?.status,
      response: err.response?.data,
    });

    if (
      err.code === "ECONNABORTED" ||
      err.code === "ETIMEDOUT"
    ) {
      setError(
        "The AI coach is taking too long to respond. Please try again."
      );
    } else if (err.response?.status === 429) {
      setError(
        "Too many AI requests. Please wait before trying again."
      );
    } else if (!err.response) {
      setError(
        "Unable to connect to the AI server. Check your connection."
      );
    } else {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Something went wrong. Please try again."
      );
    }
  } finally {
    busyRef.current = false;
    setLoading(false);
  }
}

  // ==========================================
  // 3. GENERATE PERSONAL COACHING
  // ==========================================

  function generateCoaching() {
    runAction(async () => {
      const data = await getPersonalCoaching();

      setResult(data);
    });
  }

  // ==========================================
  // 4. GENERATE PERSONALIZED HABIT PLAN
  // ==========================================

  function generatePlan(event) {
    event.preventDefault();

    if (!goal.trim()) return;

    runAction(async () => {
      const data = await createHabitPlan({
        goal: goal.trim(),
        duration,
        experienceLevel,
        availableMinutes,
        difficulty,
      });

      setResult(data);
    });
  }

  // ==========================================
  // 5. AI CHAT
  // ==========================================

  function sendMessage(event) {
    event.preventDefault();

    if (!question.trim()) return;

    runAction(async () => {
      await sendCoachMessage(question.trim());

      setQuestion("");
    });
  }

  // ==========================================
  // 6. SAVE AND DELETE HISTORY
  // ==========================================

  function toggleSaved(item) {
    runAction(async () => {
      await saveCoachHistory(
        item._id,
        !item.isSaved
      );
    });
  }

  function removeHistory(id) {
    if (!window.confirm("Delete this AI insight?")) {
      return;
    }

    runAction(async () => {
      await deleteCoachHistory(id);

      setResult((previous) =>
        previous?.historyId === id
          ? null
          : previous
      );
    });
  }

  const visibleHistory =
    tab === "saved"
      ? history.filter((item) => item.isSaved)
      : tab === "chat"
      ? history
          .filter((item) => item.type === "chat")
          .reverse()
      : history;

  const savedResult = history.find(
    (item) => item._id === result?.historyId
  );

  // ==========================================
  // 7. USER INTERFACE
  // ==========================================

  return (
    <section className="card min-w-0 p-3 md:p-6 space-y-4 md:space-y-5">

      {/* Header */}

      <div className="flex items-center gap-3">

        <div className="w-12 h-12 rounded-xl bg-orange-500 text-white flex items-center justify-center">
          <Sparkles size={24} />
        </div>

        <div>
          <h2 className="text-xl font-semibold">
            Your AI Habit Coach
          </h2>

          <p className="text-sm text-muted">
            Personalized guidance for better habits.
          </p>
        </div>

      </div>

      {/* Navigation */}

      <div className="grid grid-cols-2 min-[380px]:grid-cols-3 lg:flex lg:flex-wrap gap-2">

        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            disabled={loading}
            onClick={() => {
              setTab(id);
              setResult(null);
              setError("");
            }}
            className={`flex min-w-0 min-h-[44px] items-center justify-center gap-1.5 px-2 md:px-3 py-2 rounded-lg text-xs md:text-sm transition ${
              tab === id
                ? "bg-orange-500 text-white"
                : "bg-gray-500/10 hover:bg-gray-500/20"
            }`}
          >
            <Icon size={16} />

            {label}
          </button>
        ))}

      </div>

      {/* Error message */}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-500/10 text-rose-500 p-3 text-sm"
        >
          {error}
        </div>
      )}

      {/* Personalized coaching */}

      {tab === "coach" && (
        <div className="space-y-3">

          <h3 className="font-medium">
            Personalized Coaching Report
          </h3>

          <p className="text-sm text-muted">
            Analyze your last 30 days and receive
            practical recommendations.
          </p>

          <button
            type="button"
            disabled={loading}
            onClick={generateCoaching}
            className="btn-primary w-full sm:w-auto flex items-center justify-center gap-2"
          >
            <Sparkles size={16} />

            Generate Coaching
          </button>

        </div>
      )}

      {/* Personalized habit plan */}

      {tab === "plan" && (
        <form
          onSubmit={generatePlan}
          className="space-y-4"
        >

          {/* Goal input */}

          <div>
            <label
              htmlFor="coach-goal"
              className="label"
            >
              What is your goal?
            </label>

            <textarea
              id="coach-goal"
              className="input min-h-[100px]"
              placeholder="Example: I want to become a runner, learn programming, or improve my fitness."
              value={goal}
              onChange={(e) =>
                setGoal(e.target.value)
              }
              maxLength={500}
              disabled={loading}
              required
            />

            <p className="text-xs text-muted text-right">
              {goal.length}/500
            </p>
          </div>

          {/* Plan duration */}

          <div>
            <label className="label">
              Plan Duration
            </label>

            <div className="flex gap-2">

              {[7, 14, 30].map((value) => (
                <button
                  key={value}
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    setDuration(value)
                  }
                  className={`px-4 py-2 rounded-lg text-sm ${
                    duration === value
                      ? "bg-orange-500 text-white"
                      : "bg-gray-500/10"
                  }`}
                >
                  {value} Days
                </button>
              ))}

            </div>
          </div>

          {/* Goal personalization settings */}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

            {/* Experience level */}

            <div>
              <label
                htmlFor="experience-level"
                className="label"
              >
                Experience Level
              </label>

              <select
                id="experience-level"
                className="input"
                value={experienceLevel}
                disabled={loading}
                onChange={(e) =>
                  setExperienceLevel(
                    e.target.value
                  )
                }
              >
                <option value="beginner">
                  Beginner
                </option>

                <option value="intermediate">
                  Intermediate
                </option>

                <option value="advanced">
                  Advanced
                </option>
              </select>
            </div>

            {/* Available time */}

            <div>
              <label
                htmlFor="available-time"
                className="label"
              >
                Available Time
              </label>

              <select
                id="available-time"
                className="input"
                value={availableMinutes}
                disabled={loading}
                onChange={(e) =>
                  setAvailableMinutes(
                    Number(e.target.value)
                  )
                }
              >
                {[15, 30, 45, 60, 90].map(
                  (minutes) => (
                    <option
                      key={minutes}
                      value={minutes}
                    >
                      {minutes} min/day
                    </option>
                  )
                )}
              </select>
            </div>

            {/* Difficulty */}

            <div>
              <label
                htmlFor="plan-difficulty"
                className="label"
              >
                Plan Difficulty
              </label>

              <select
                id="plan-difficulty"
                className="input"
                value={difficulty}
                disabled={loading}
                onChange={(e) =>
                  setDifficulty(
                    e.target.value
                  )
                }
              >
                <option value="easy">
                  Easy
                </option>

                <option value="moderate">
                  Moderate
                </option>

                <option value="challenging">
                  Challenging
                </option>
              </select>
            </div>

          </div>

          {/* Generate plan button */}

          <button
            type="submit"
            disabled={loading || !goal.trim()}
            className="btn-primary w-full sm:w-auto flex items-center justify-center gap-2"
          >
            {loading ? (
              <Loader2
                size={16}
                className="animate-spin"
              />
            ) : (
              <Target size={16} />
            )}

            {loading
              ? "Generating My Plan..."
              : "Generate My Plan"}
          </button>

        </form>
      )}

      {/* Generated report */}

      {result && (
        <div className="glass rounded-xl p-4 space-y-4">

          <div className="flex items-center justify-between gap-2">

            <span className="text-xs text-muted">
              {result.source === "fallback"
                ? "Offline recommendation"
                : "AI-generated recommendation"}
            </span>

            {savedResult && (
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  toggleSaved(savedResult)
                }
                className="flex items-center gap-1 text-sm text-orange-500"
              >
                <Bookmark
                  size={16}
                  fill={
                    savedResult.isSaved
                      ? "currentColor"
                      : "none"
                  }
                />

                {savedResult.isSaved
                  ? "Saved"
                  : "Save"}
              </button>
            )}

          </div>

          {/* Generated goal information */}

          {result.goal && (
            <div className="rounded-xl bg-orange-500/5 border border-orange-500/20 p-4 space-y-3">

              <h3 className="font-semibold">
                {result.goal}
              </h3>

              <div className="flex flex-wrap gap-2 text-xs">

                <span className="bg-orange-500/10 text-orange-500 px-3 py-1 rounded-full">
                  {result.duration} Days
                </span>

                <span className="bg-gray-500/10 px-3 py-1 rounded-full capitalize">
                  {result.experienceLevel || "beginner"}
                </span>

                <span className="bg-gray-500/10 px-3 py-1 rounded-full">
                  {result.availableMinutes || 30} min/day
                </span>

                <span className="bg-gray-500/10 px-3 py-1 rounded-full capitalize">
                  {result.difficulty || "moderate"}
                </span>

              </div>

              {result.source === "fallback" && (
                <p className="text-xs text-muted">
                  Offline templates may not fully match
                  your selected experience, time or
                  difficulty.
                </p>
              )}

            </div>
          )}

          {/* Recommended habits */}

          <RecommendedHabits
            habits={result.recommendedHabits || []}
            disabled={loading}
          />

          <StartGoalButton
  key={result.historyId}
  historyId={result.historyId}
  habits={result.recommendedHabits || []}
  disabled={loading}
  onStarted={() => {
    setResult(null);
    setTab("goals");
  }}
/>

          {/* Full plan */}

          <Markdown>
            {result.content}
          </Markdown>

        </div>
      )}

      {/* History, saved insights and chat */}

      {["history", "saved", "chat"].includes(tab) && (
        <div className="space-y-3">

          {historyLoading && (
            <p className="text-sm text-muted">
              Loading history...
            </p>
          )}

          {!historyLoading && !visibleHistory.length && (
            <div className="text-center py-8 text-sm text-muted">
              {tab === "saved"
                ? "No saved insights yet."
                : tab === "chat"
                ? "Ask your AI coach a question."
                : "No coaching history yet."}
            </div>
          )}

          <div className="max-h-[500px] overflow-y-auto space-y-3">

            {visibleHistory.map((item) => (
              <div
                key={item._id}
                className="glass rounded-xl p-4 space-y-3"
              >

                {/* History header */}

                <div className="flex flex-wrap items-start justify-between gap-3">

                  <div className="min-w-0">

                    <h4 className="font-medium break-words">
                      {item.type === "chat"
                        ? item.question
                        : item.title}
                    </h4>

                    <p className="text-xs text-muted">
                      {new Date(
                        item.createdAt
                      ).toLocaleString()}

                      {" · "}

                      {item.source === "fallback"
                        ? "Offline"
                        : "AI"}
                    </p>

                  </div>

                  {/* Save and delete buttons */}

                  <div className="flex gap-2 shrink-0">

                    <button
                      type="button"
                      disabled={loading}
                      aria-label={
                        item.isSaved
                          ? "Unsave insight"
                          : "Save insight"
                      }
                      onClick={() =>
                        toggleSaved(item)
                      }
                    >
                      <Bookmark
                        size={17}
                        className="text-orange-500"
                        fill={
                          item.isSaved
                            ? "currentColor"
                            : "none"
                        }
                      />
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      aria-label="Delete insight"
                      onClick={() =>
                        removeHistory(item._id)
                      }
                    >
                      <Trash2
                        size={17}
                        className="text-rose-500"
                      />
                    </button>

                  </div>

                </div>

                {/* Saved goal information */}

                {item.goal && (
                  <p className="text-sm text-muted">
                    Goal: {item.goal}
                  </p>
                )}

                {item.type === "habit_plan" && (
                  <>
                    <div className="flex flex-wrap gap-2 text-xs">

                      {item.duration && (
                        <span className="bg-orange-500/10 text-orange-500 px-3 py-1 rounded-full">
                          {item.duration} Days
                        </span>
                      )}

                      {item.experienceLevel && (
                        <span className="bg-gray-500/10 px-3 py-1 rounded-full capitalize">
                          {item.experienceLevel}
                        </span>
                      )}

                      {item.availableMinutes && (
                        <span className="bg-gray-500/10 px-3 py-1 rounded-full">
                          {item.availableMinutes} min/day
                        </span>
                      )}

                      {item.difficulty && (
                        <span className="bg-gray-500/10 px-3 py-1 rounded-full capitalize">
                          {item.difficulty}
                        </span>
                      )}

                    </div>

                    {item.source === "fallback" && (
                      <p className="text-xs text-muted">
                        Offline templates may not fully
                        match the selected preferences.
                      </p>
                    )}

                    <RecommendedHabits
                      habits={
                        item.recommendedHabits || []
                      }
                      disabled={loading}
                    />
                    <StartGoalButton
  historyId={item._id}
  habits={item.recommendedHabits || []}
  disabled={loading}
  onStarted={() => {
    setResult(null);
    setTab("goals");
  }}
/>
                  </>
                )}

                <Markdown>
                  {item.content}
                </Markdown>

              </div>
            ))}

          </div>

        </div>
      )}

      {/* Chat input */}

      {tab === "chat" && (
        <form
          onSubmit={sendMessage}
          className="flex gap-2"
        >

          <input
            className="input min-w-0 flex-1"
            placeholder="Ask your AI coach..."
            aria-label="Ask your AI coach"
            value={question}
            onChange={(e) =>
              setQuestion(e.target.value)
            }
            maxLength={2000}
            disabled={loading}
          />

          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="btn-primary px-4"
            aria-label="Send message"
          >
            <Send size={18} />
          </button>

        </form>
      )}

      {/* Goal progress dashboard */}

{tab === "goals" && (
  <GoalDashboard />
)}

      {/* Loading indicator */}

      {loading && (
        <div className="flex items-center gap-2 text-sm text-muted">

          <Loader2
            size={18}
            className="animate-spin text-orange-500"
          />

          Processing your request...

        </div>
      )}

    </section>
  );
}