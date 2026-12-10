import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Trophy,
  Plus,
  Users,
  CalendarDays,
  Target,
  Globe,
  Lock,
  UserPlus,
  RefreshCw,
  Loader2,
  X,
  Medal,
  LogOut,
  Check,
} from "lucide-react";

import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";

import {
  getChallenges,
  createChallenge,
  inviteFriend,
  joinChallenge,
  declineInvitation,
  leaveChallenge,
  getChallengeLeaderboard,
  cancelChallenge,
} from "../api/challengeApi.js";

// ==========================================
// HELPERS
// ==========================================

const categories = [
  "General",
  "Fitness",
  "Health",
  "Study",
  "Productivity",
  "Mindfulness",
  "Reading",
  "Personal Growth",
];

const tabs = [
  { value: "mine", label: "My Challenges" },
  { value: "discover", label: "Discover" },
  { value: "invitations", label: "Invitations" },
];

function todayKey(timezone = "UTC") {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function addDays(date, days) {
  const value = new Date(`${date}T12:00:00Z`);

  value.setUTCDate(value.getUTCDate() + days);

  return value.toISOString().slice(0, 10);
}

function durationDays(start, end) {
  if (!start || !end) return 0;

  return Math.round(
    (
      new Date(`${end}T00:00:00Z`) -
      new Date(`${start}T00:00:00Z`)
    ) / 86400000
  ) + 1;
}

function initialForm(timezone) {
  const today = todayKey(timezone);

  return {
    title: "",
    description: "",
    category: "General",
    icon: "🏆",
    color: "#f97316",
    startDate: today,
    endDate: addDays(today, 6),
    targetCompletions: 7,
    visibility: "friends",
    maxParticipants: 20,
    habitId: "",
  };
}

const errorMessage = (error, fallback) =>
  error?.response?.data?.message || fallback;

const statusStyles = {
  upcoming: "bg-blue-500/10 text-blue-500",
  active: "bg-green-500/10 text-green-500",
  completed: "bg-purple-500/10 text-purple-500",
  cancelled: "bg-rose-500/10 text-rose-500",
};

// ==========================================
// CREATE CHALLENGE MODAL
// ==========================================

function CreateChallengeModal({
  habits,
  timezone,
  onClose,
  onCreated,
}) {
  const [form, setForm] = useState(
    () => initialForm(timezone)
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const savingRef = useRef(false);

  const duration = durationDays(
    form.startDate,
    form.endDate
  );

  const update = (field, value) => {
    setForm((old) => ({
      ...old,
      [field]: value,
    }));
  };

  const submit = async (event) => {
    event.preventDefault();

    if (savingRef.current) return;

    setError("");

    if (!form.title.trim()) {
      return setError("Enter a challenge title.");
    }

    if (!form.habitId) {
      return setError("Select a habit.");
    }

    if (
      form.startDate < todayKey(timezone) ||
      duration < 1 ||
      duration > 365
    ) {
      return setError(
        "Choose a valid date range of 1–365 days."
      );
    }

    const target = Number(form.targetCompletions);
    const capacity = Number(form.maxParticipants);

    if (
      !Number.isInteger(target) ||
      target < 1 ||
      target > duration
    ) {
      return setError(
        `Target must be between 1 and ${duration}.`
      );
    }

    if (
      !Number.isInteger(capacity) ||
      capacity < 2 ||
      capacity > 100
    ) {
      return setError(
        "Participants must be between 2 and 100."
      );
    }

    savingRef.current = true;
    setSaving(true);

    try {
      await createChallenge({
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        targetCompletions: target,
        maxParticipants: capacity,
      });

      onCreated();
    } catch (err) {
      setError(
        errorMessage(err, "Unable to create challenge.")
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="challenge-modal-title"
        className="card w-full max-w-xl max-h-[90dvh] overflow-y-auto overscroll-contain p-3 md:p-6 bg-white dark:bg-[#1c1917]"
      >
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <h2
              id="challenge-modal-title"
              className="text-xl font-semibold"
            >
              Create Challenge
            </h2>

            <p className="text-sm text-muted mt-1">
              Build better habits together.
            </p>
          </div>

          <button
            className="btn-ghost"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className="text-sm text-rose-500 bg-rose-500/10 rounded-xl p-3 mb-4">
            {error}
          </div>
        )}

        <form
          onSubmit={submit}
          className="space-y-4"
        >
          <div>
            <label className="label">
              Challenge title
            </label>

            <input
              className="input"
              value={form.title}
              maxLength={100}
              onChange={(e) =>
                update("title", e.target.value)
              }
              placeholder="7-Day Reading Challenge"
              required
            />
          </div>

          <div>
            <label className="label">
              Description
            </label>

            <textarea
              className="input min-h-24"
              value={form.description}
              maxLength={500}
              onChange={(e) =>
                update("description", e.target.value)
              }
              placeholder="Describe your challenge..."
            />
          </div>

          <div>
            <label className="label">
              Category
            </label>

            <select
              className="input"
              value={form.category}
              onChange={(e) =>
                update("category", e.target.value)
              }
            >
              {categories.map((category) => (
                <option key={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
            <div>
              <label className="label">
                Start date
              </label>

              <input
                type="date"
                className="input"
                min={todayKey(timezone)}
                value={form.startDate}
                onChange={(e) =>
                  update("startDate", e.target.value)
                }
                required
              />
            </div>

            <div>
              <label className="label">
                End date
              </label>

              <input
                type="date"
                className="input"
                min={form.startDate}
                value={form.endDate}
                onChange={(e) =>
                  update("endDate", e.target.value)
                }
                required
              />
            </div>
          </div>

          <div className="rounded-xl bg-brand-500/10 p-3 text-sm text-brand-500">
            Challenge duration: {Math.max(0, duration)} days
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
            <div>
              <label className="label">
                Target completions
              </label>

              <input
                type="number"
                className="input"
                min={1}
                max={Math.max(1, duration)}
                value={form.targetCompletions}
                onChange={(e) =>
                  update(
                    "targetCompletions",
                    e.target.value
                  )
                }
                required
              />
            </div>

            <div>
              <label className="label">
                Max participants
              </label>

              <input
                type="number"
                className="input"
                min={2}
                max={100}
                value={form.maxParticipants}
                onChange={(e) =>
                  update(
                    "maxParticipants",
                    e.target.value
                  )
                }
                required
              />
            </div>
          </div>

          <div>
            <label className="label">
              Visibility
            </label>

            <select
              className="input"
              value={form.visibility}
              onChange={(e) =>
                update("visibility", e.target.value)
              }
            >
              <option value="public">
                Public — Anyone can join
              </option>

              <option value="friends">
                Friends — Friends can join
              </option>

              <option value="private">
                Private — Invitation only
              </option>
            </select>
          </div>

          <div>
            <label className="label">
              Link your habit
            </label>

            <select
              className="input"
              value={form.habitId}
              onChange={(e) =>
                update("habitId", e.target.value)
              }
              required
            >
              <option value="">
                Select a habit
              </option>

              {habits.map((habit) => (
                <option
                  key={habit._id}
                  value={habit._id}
                >
                  {habit.icon} {habit.name}
                </option>
              ))}
            </select>

            <p className="text-xs text-muted mt-2">
              Completing this habit during the challenge
              contributes to your score.
            </p>

            {!habits.length && (
              <p className="text-xs text-amber-500 mt-2">
                Create an active habit before starting
                a challenge.
              </p>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-3">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="btn-primary"
              disabled={saving || !habits.length}
            >
              {saving ? (
                <Loader2
                  size={16}
                  className="animate-spin"
                />
              ) : (
                <Trophy size={16} />
              )}

              {saving ? "Creating..." : "Create Challenge"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// CHALLENGE LEADERBOARD
// ==========================================

function ChallengeLeaderboard({ board }) {
  if (!board) return null;

  const entries = board.entries || [];

  return (
    <div className="border-t divider mt-4 pt-4">
      <div className="flex items-center gap-2 mb-4">
        <Medal
          size={18}
          className="text-amber-500"
        />

        <h3 className="font-medium">
          Challenge Leaderboard
        </h3>
      </div>

      {!entries.length && (
        <p className="text-sm text-muted">
          No participants yet.
        </p>
      )}

      <div className="space-y-4">
        {entries.map((entry) => (
          <div
            key={entry.userId}
            className={`rounded-xl p-3 ${
              entry.isYou
                ? "bg-brand-500/10"
                : "glass"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="font-semibold w-7">
                #{entry.rank}
              </span>

              <div className="w-9 h-9 rounded-full bg-brand-500/20 text-brand-500 flex items-center justify-center font-semibold">
                {entry.avatar ||
                  entry.name?.charAt(0)?.toUpperCase() ||
                  "?"}
              </div>

              <div className="flex-1 min-w-0">
                <div className="font-medium break-words">
                  {entry.name || entry.username}

                  {entry.isYou && (
                    <span className="text-xs text-brand-500 ml-2">
                      You
                    </span>
                  )}
                </div>

                <div className="text-xs text-muted">
                  {entry.username
                    ? `@${entry.username}`
                    : ""}
                </div>
              </div>

              {entry.achieved && (
                <Trophy
                  size={18}
                  className="text-amber-500"
                />
              )}

              <span className="text-sm font-semibold">
                {entry.completions}/{entry.target}
              </span>
            </div>

            <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden mt-3">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-500 to-amber-400 transition-all duration-500"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, entry.progress || 0)
                  )}%`,
                }}
              />
            </div>

            <div className="flex justify-between mt-2 text-xs text-muted">
              <span>
                {entry.achieved
                  ? "Target achieved"
                  : "In progress"}
              </span>

              <span>{entry.progress || 0}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ==========================================
// INDIVIDUAL CHALLENGE CARD
// ==========================================

function ChallengeCard({
  challenge,
  habits,
  friends,
  onUpdated,
}) {
  const [habitId, setHabitId] = useState("");
  const [friendId, setFriendId] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [board, setBoard] = useState(null);
  const [showBoard, setShowBoard] = useState(false);

  const busyRef = useRef(false);
  useEffect(() => {
  if (!showBoard) return;

  let cancelled = false;
  let requesting = false;

  const refreshScores = async () => {
    if (
      cancelled ||
      requesting ||
      busyRef.current ||
      document.visibilityState !== "visible" ||
      !navigator.onLine
    ) {
      return;
    }

    requesting = true;

    try {
      const result =
        await getChallengeLeaderboard(
          challenge._id
        );

      if (!cancelled && !busyRef.current) {
        setBoard(result);
      }
    } catch (error) {
      console.error(
        "Challenge score refresh failed:",
        error.message
      );
    } finally {
      requesting = false;
    }
  };

  const interval = setInterval(
    refreshScores,
    15000
  );

  window.addEventListener(
    "focus",
    refreshScores
  );

  window.addEventListener(
    "challenges-updated",
    refreshScores
  );

  return () => {
    cancelled = true;

    clearInterval(interval);

    window.removeEventListener(
      "focus",
      refreshScores
    );

    window.removeEventListener(
      "challenges-updated",
      refreshScores
    );
  };
}, [showBoard, challenge._id]);

  const joined =
    challenge.membershipStatus === "joined";

  const invited =
    challenge.membershipStatus === "invited";

  const isCreator = challenge.isCreator;

  const available =
    challenge.status === "active" ||
    challenge.status === "upcoming";

  const full =
    challenge.participantCount >=
    challenge.maxParticipants;

  const run = async (callback, message) => {
    if (busyRef.current) return;

    busyRef.current = true;
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await callback();

      setSuccess(message);

      await onUpdated();

      if (showBoard) {
        const result =
          await getChallengeLeaderboard(challenge._id);

        setBoard(result);
      }
    } catch (err) {
      setError(
        errorMessage(err, "Something went wrong.")
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const loadBoard = async () => {
    if (busyRef.current) return;

    busyRef.current = true;
    setBusy(true);
    setError("");

    try {
      const result =
        await getChallengeLeaderboard(challenge._id);

      setBoard(result);
      setShowBoard(true);
    } catch (err) {
      setError(
        errorMessage(err, "Unable to load leaderboard.")
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const join = () => {
    if (!habitId) {
      return setError("Select a habit to join.");
    }

    return run(
      () => joinChallenge(challenge._id, habitId),
      "Challenge joined successfully!"
    );
  };

  const invite = () => {
    if (!friendId) {
      return setError("Select a friend to invite.");
    }

    return run(async () => {
      await inviteFriend(challenge._id, friendId);

      setFriendId("");
    }, "Invitation sent!");
  };

  const leave = () => {
    if (!window.confirm("Leave this challenge?")) {
      return;
    }

    return run(
      () => leaveChallenge(challenge._id),
      "You left the challenge."
    );
  };

  const cancel = () => {
    if (
      !window.confirm(
        "Cancel this challenge for all participants?"
      )
    ) {
      return;
    }

    return run(
      () => cancelChallenge(challenge._id),
      "Challenge cancelled."
    );
  };

  const linkedHabit = habits.find(
    (habit) =>
      String(habit._id) ===
      String(challenge.myHabitId)
  );

  return (
    <div className="card min-w-0 p-3 md:p-5 space-y-4">
      <div className="flex items-start gap-3">
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0"
          style={{
            backgroundColor: `${challenge.color || "#f97316"}20`,
          }}
        >
          {challenge.icon || "🏆"}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-lg break-words">
            {challenge.title}
          </h3>

          <p className="text-xs text-muted mt-1">
            {challenge.category || "General"}
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs capitalize ${
            statusStyles[challenge.status] || ""
          }`}
        >
          {challenge.status}
        </span>
      </div>

      {challenge.description && (
        <p className="text-sm text-muted break-words">
          {challenge.description}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <span className="chip flex items-center gap-1">
          {challenge.visibility === "public" ? (
            <Globe size={13} />
          ) : challenge.visibility === "private" ? (
            <Lock size={13} />
          ) : (
            <Users size={13} />
          )}

          <span className="capitalize">
            {challenge.visibility}
          </span>
        </span>

        {isCreator && (
          <span className="chip">
            Creator
          </span>
        )}

        {joined && (
          <span className="chip text-green-500">
            <Check size={13} />
            Joined
          </span>
        )}

        {invited && (
          <span className="chip text-amber-500">
            Invitation pending
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
        <div className="glass rounded-xl p-3">
          <div className="flex items-center gap-2 text-xs text-muted">
            <Target size={14} />
            Target
          </div>

          <div className="font-semibold mt-1">
            {challenge.targetCompletions} completions
          </div>
        </div>

        <div className="glass rounded-xl p-3">
          <div className="flex items-center gap-2 text-xs text-muted">
            <Users size={14} />
            Participants
          </div>

          <div className="font-semibold mt-1">
            {challenge.participantCount || 0}/
            {challenge.maxParticipants}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-muted">
        <CalendarDays size={15} />

        {challenge.startDate} — {challenge.endDate}
      </div>

      {joined && (
        <div className="rounded-xl bg-brand-500/10 p-3 text-sm">
          <span className="text-muted">
            Your linked habit:
          </span>{" "}

          <span className="font-medium">
            {linkedHabit
              ? `${linkedHabit.icon || ""} ${linkedHabit.name}`
              : "Habit unavailable or archived"}
          </span>
        </div>
      )}

      {error && (
        <div className="text-sm text-rose-500 bg-rose-500/10 rounded-xl p-3">
          {error}
        </div>
      )}

      {success && (
        <div className="text-sm text-green-500 bg-green-500/10 rounded-xl p-3">
          {success}
        </div>
      )}

      {/* JOIN CHALLENGE */}

      {!joined && available && (
        <div className="space-y-3 border-t divider pt-4">
          {full ? (
            <p className="text-sm text-amber-500">
              This challenge is full.
            </p>
          ) : (
            <>
              <label className="label">
                Select your participating habit
              </label>

              <select
                className="input"
                value={habitId}
                onChange={(e) =>
                  setHabitId(e.target.value)
                }
              >
                <option value="">
                  Select habit
                </option>

                {habits.map((habit) => (
                  <option
                    key={habit._id}
                    value={habit._id}
                  >
                    {habit.icon} {habit.name}
                  </option>
                ))}
              </select>

              <button
                className="btn-primary w-full"
                disabled={busy || !habitId}
                onClick={join}
              >
                <UserPlus size={16} />

                {invited
                  ? "Accept & Join"
                  : "Join Challenge"}
              </button>
            </>
          )}

          {invited && (
            <button
              className="btn-secondary w-full"
              disabled={busy}
              onClick={() =>
                run(
                  () =>
                    declineInvitation(challenge._id),
                  "Invitation declined."
                )
              }
            >
              Decline Invitation
            </button>
          )}
        </div>
      )}

      {/* INVITE FRIENDS */}

      {isCreator && available && (
        <div className="border-t divider pt-4 space-y-3">
          <h4 className="text-sm font-medium">
            Invite a friend
          </h4>

          {friends.length ? (
            <div className="flex gap-2">
              <select
                className="input min-w-0 flex-1 min-w-0"
                value={friendId}
                onChange={(e) =>
                  setFriendId(e.target.value)
                }
              >
                <option value="">
                  Select friend
                </option>

                {friends.map((friend) => (
                  <option
                    key={friend._id}
                    value={friend._id}
                  >
                    {friend.name} (@{friend.username})
                  </option>
                ))}
              </select>

              <button
                className="btn-secondary"
                disabled={busy || !friendId}
                onClick={invite}
              >
                <UserPlus size={16} />
                Invite
              </button>
            </div>
          ) : (
            <p className="text-xs text-muted">
              Add friends to invite them.
            </p>
          )}
        </div>
      )}

      {/* CHALLENGE ACTIONS */}

      <div className="flex flex-wrap gap-2 border-t divider pt-4">
        <button
          className="btn-secondary"
          disabled={busy}
          onClick={() => {
            if (showBoard) {
              setShowBoard(false);
            } else {
              loadBoard();
            }
          }}
        >
          <Trophy size={15} />

          {showBoard
            ? "Hide Leaderboard"
            : "Leaderboard"}
        </button>

        {joined && !isCreator && available && (
          <button
            className="btn-ghost text-rose-500"
            disabled={busy}
            onClick={leave}
          >
            <LogOut size={15} />
            Leave
          </button>
        )}

        {isCreator && available && (
          <button
            className="btn-ghost text-rose-500"
            disabled={busy}
            onClick={cancel}
          >
            <X size={15} />
            Cancel Challenge
          </button>
        )}

        {busy && (
          <Loader2
            size={18}
            className="animate-spin text-brand-500"
          />
        )}
      </div>

      {showBoard && (
        <>
          <button
            className="btn-ghost text-xs"
            disabled={busy}
            onClick={loadBoard}
          >
            <RefreshCw size={13} />
            Refresh Scores
          </button>

          <ChallengeLeaderboard board={board} />
        </>
      )}
    </div>
  );
}

// ==========================================
// MAIN CHALLENGES COMPONENT
// ==========================================

export default function Challenges({ friends = [] }) {
  const { user } = useAuth();

  const timezone = user?.timezone || "UTC";

  const [challenges, setChallenges] = useState([]);
  const [habits, setHabits] = useState([]);

  const [tab, setTab] = useState("mine");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showCreate, setShowCreate] = useState(false);

  const [error, setError] = useState("");

  const loadVersion = useRef(0);

  const load = useCallback(async () => {
    const version = ++loadVersion.current;

    setRefreshing(true);
    setError("");

    try {
      const [challengeResult, habitResult] =
        await Promise.allSettled([
          getChallenges(),
          api.get("/habits"),
        ]);

      if (version !== loadVersion.current) {
        return;
      }

      const errors = [];

      if (challengeResult.status === "fulfilled") {
        setChallenges(
          challengeResult.value.challenges || []
        );
      } else {
        errors.push(
          errorMessage(
            challengeResult.reason,
            "Unable to load challenges."
          )
        );
      }

      if (habitResult.status === "fulfilled") {
        const result = habitResult.value.data;

        const list = Array.isArray(result)
          ? result
          : result.habits || [];

        setHabits(
          list.filter((habit) => !habit.isArchived)
        );
      } else {
        errors.push("Unable to load your habits.");
      }

      setError(errors.join(" "));
    } finally {
      if (version === loadVersion.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    load();

    const interval = setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        navigator.onLine
      ) {
        load();
      }
    }, 30000);

    const onFocus = () => load();

    window.addEventListener("focus", onFocus);
    window.addEventListener(
  "challenges-updated",
  onFocus
);


    return () => {
      loadVersion.current += 1;

      clearInterval(interval);

      window.removeEventListener("focus", onFocus);
          window.removeEventListener(
      "challenges-updated",
      onFocus
    );
    };
  }, [load]);

  const mine = challenges.filter(
    (challenge) =>
      challenge.isCreator ||
      challenge.membershipStatus === "joined"
  );

  const invitations = challenges.filter(
    (challenge) =>
      challenge.membershipStatus === "invited" &&
      ["active", "upcoming"].includes(challenge.status)
  );

  const discover = challenges.filter(
    (challenge) =>
      !challenge.isCreator &&
      !["joined", "invited"].includes(
        challenge.membershipStatus
      ) &&
      challenge.visibility !== "private" &&
      ["active", "upcoming"].includes(challenge.status)
  );

  const visible =
    tab === "mine"
      ? mine
      : tab === "invitations"
        ? invitations
        : discover;

return (
  <section
    id="social-challenges"
    className="space-y-5 scroll-mt-24"
  >
      <div className="card min-w-0 p-3 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <Trophy size={24} />
            </div>

            <div>
              <h2 className="text-xl font-semibold">
                Social Challenges
              </h2>

              <p className="text-sm text-muted mt-1">
                Build habits. Compete. Grow together.
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              className="btn-secondary"
              disabled={refreshing}
              onClick={load}
              aria-label="Refresh challenges"
            >
              <RefreshCw
                size={16}
                className={
                  refreshing ? "animate-spin" : ""
                }
              />
            </button>

            <button
              className="btn-primary"
              onClick={() => setShowCreate(true)}
            >
              <Plus size={17} />
              Create Challenge
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 md:gap-3 mt-4 min-w-0">
          <div className="glass rounded-xl p-4 text-center">
            <div className="text-2xl font-semibold">
              {mine.length}
            </div>

            <div className="text-xs text-muted mt-1">
              My Challenges
            </div>
          </div>

          <div className="glass rounded-xl p-4 text-center">
            <div className="text-2xl font-semibold text-green-500">
              {
                mine.filter(
                  (challenge) =>
                    challenge.status === "active"
                ).length
              }
            </div>

            <div className="text-xs text-muted mt-1">
              Active
            </div>
          </div>

          <div className="glass rounded-xl p-4 text-center">
            <div className="text-2xl font-semibold text-amber-500">
              {invitations.length}
            </div>

            <div className="text-xs text-muted mt-1">
              Invitations
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mt-5">
          {tabs.map((item) => (
            <button
              key={item.value}
              className={
                tab === item.value
                  ? "btn-primary"
                  : "btn-secondary"
              }
              onClick={() => setTab(item.value)}
            >
              {item.label}

              {item.value === "invitations" &&
                invitations.length > 0 && (
                  <span className="rounded-full bg-amber-500 text-white px-2 py-0.5 text-xs">
                    {invitations.length}
                  </span>
                )}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="text-sm text-rose-500 bg-rose-500/10 rounded-xl p-4">
          {error}
        </div>
      )}

      {loading ? (
        <div className="card p-10 flex justify-center">
          <Loader2 className="animate-spin text-brand-500" />
        </div>
      ) : visible.length ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 md:gap-5 min-w-0">
          {visible.map((challenge) => (
            <ChallengeCard
              key={challenge._id}
              challenge={challenge}
              habits={habits}
              friends={friends}
              onUpdated={load}
            />
          ))}
        </div>
      ) : (
        <div className="card p-10 text-center">
          <Trophy
            size={40}
            className="mx-auto text-muted mb-4"
          />

          <h3 className="font-semibold">
            {tab === "mine"
              ? "No challenges yet"
              : tab === "invitations"
                ? "No pending invitations"
                : "No available challenges"}
          </h3>

          <p className="text-sm text-muted mt-2">
            {tab === "mine"
              ? "Create a challenge or join one to get started."
              : tab === "invitations"
                ? "Challenge invitations from friends will appear here."
                : "Discover challenges when other users create them."}
          </p>

          {tab === "mine" && (
            <button
              className="btn-primary mt-5"
              onClick={() => setShowCreate(true)}
            >
              <Plus size={16} />
              Create Your First Challenge
            </button>
          )}
        </div>
      )}

      {showCreate && (
        <CreateChallengeModal
          habits={habits}
          timezone={timezone}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false);
            setTab("mine");
            load();
          }}
        />
      )}
    </section>
  );
}