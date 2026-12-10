import {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

import {
  Trophy,
  Flame,
  Zap,
  Target,
  Lock,
  CheckCircle2,
  RefreshCw,
  Loader2,
  Star,
  Medal,
} from "lucide-react";

import {
  getGamification,
} from "../api/gamificationApi.js";

const categories = [
  { key: "all", label: "All Badges" },
  { key: "habits", label: "Habits" },
  { key: "streaks", label: "Streaks" },
  { key: "consistency", label: "Consistency" },
  { key: "social", label: "Social" },
  { key: "goals", label: "Goals" },
];

function getLevelTitle(level) {
  if (level >= 100) return "Habit Legend";
  if (level >= 50) return "Habit Master";
  if (level >= 25) return "Habit Champion";
  if (level >= 15) return "Consistency Expert";
  if (level >= 10) return "Habit Warrior";
  if (level >= 5) return "Habit Builder";

  return "Habit Explorer";
}

function ProgressBar({
  progress = 0,
  color = "#f59e0b",
}) {
  return (
    <div className="h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{
          width: `${Math.max(
            0,
            Math.min(100, progress)
          )}%`,
          backgroundColor: color,
        }}
      />
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}) {
  return (
    <div className="card min-w-0 p-3 md:p-4">
      <Icon
        size={22}
        style={{ color }}
      />

      <div className="text-lg md:text-2xl font-bold mt-2 md:mt-3">
        {value}
      </div>

      <p className="text-xs text-muted mt-1">
        {label}
      </p>
    </div>
  );
}

function AchievementCard({ achievement }) {
  const unlocked = achievement.unlocked;

  return (
    <div
      className={`card min-w-0 p-3 md:p-5 relative transition-all ${
        unlocked
          ? "hover:-translate-y-1"
          : "opacity-70"
      }`}
      style={
        unlocked
          ? {
              borderColor:
                `${achievement.color}60`,
            }
          : undefined
      }
    >
      <div className="flex items-start justify-between">
        <div
          className="w-11 h-11 md:w-14 md:h-14 rounded-2xl flex items-center justify-center text-xl md:text-3xl"
          style={{
            backgroundColor:
              `${achievement.color}20`,
            filter: unlocked
              ? "none"
              : "grayscale(1)",
          }}
        >
          {achievement.icon}
        </div>

        {unlocked ? (
          <CheckCircle2
            size={20}
            className="text-green-500"
          />
        ) : (
          <Lock
            size={18}
            className="text-muted"
          />
        )}
      </div>

      <h3 className="font-semibold mt-4">
        {achievement.name}
      </h3>

      <p className="text-sm text-muted mt-1 min-h-10">
        {achievement.description}
      </p>

      <div className="flex justify-between text-xs mt-4 mb-2">
        <span className="text-muted">
          {unlocked
            ? "Completed"
            : "Progress"}
        </span>

        <span className="font-medium">
          {unlocked
            ? achievement.requirement
            : Math.min(
                achievement.current,
                achievement.requirement
              )}
          /{achievement.requirement}
        </span>
      </div>

      <ProgressBar
        progress={achievement.progress}
        color={achievement.color}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 mt-4">
        <span className="chip text-amber-500">
          <Zap size={13} />
          +{achievement.xp} XP
        </span>

        {unlocked ? (
          <span className="text-xs text-green-500">
            {achievement.unlockedAt
              ? new Date(
                  achievement.unlockedAt
                ).toLocaleDateString()
              : "Unlocked"}
          </span>
        ) : (
          <span className="text-xs text-muted">
            Locked
          </span>
        )}
      </div>
    </div>
  );
}

export default function Achievements() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [category, setCategory] =
    useState("all");

  const [filter, setFilter] =
    useState("all");

  const requestRef = useRef(null);

  const load = useCallback(async () => {
    requestRef.current?.abort();

    const controller = new AbortController();

    requestRef.current = controller;

    setRefreshing(true);
    setError("");

    try {
      const result = await getGamification(
        controller.signal
      );

      if (!controller.signal.aborted) {
        setProfile(result);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(
          err.response?.data?.message ||
            "Unable to load achievements."
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    load();

    window.addEventListener("focus", load);

    return () => {
      requestRef.current?.abort();

      window.removeEventListener(
        "focus",
        load
      );
    };
  }, [load]);

  if (loading) {
    return (
      <div className="card p-12 flex justify-center">
        <Loader2
          size={30}
          className="animate-spin text-brand-500"
        />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="card p-8 text-center">
        <p className="text-rose-500">
          {error || "Achievements unavailable."}
        </p>

        <button
          className="btn-primary mt-4"
          onClick={load}
          disabled={refreshing}
        >
          Try Again
        </button>
      </div>
    );
  }

  const achievements = (
    profile.achievements || []
  )
    .filter((achievement) => {
      const matchesCategory =
        category === "all" ||
        achievement.category === category;

      const matchesFilter =
        filter === "all" ||
        (filter === "unlocked" &&
          achievement.unlocked) ||
        (filter === "locked" &&
          !achievement.unlocked);

      return matchesCategory && matchesFilter;
    })
    .sort(
      (a, b) =>
        Number(b.unlocked) -
          Number(a.unlocked) ||
        b.progress - a.progress
    );

  const collectionProgress =
    profile.totalAchievements > 0
      ? Math.round(
          (profile.unlockedCount /
            profile.totalAchievements) *
            100
        )
      : 0;

  return (
    <div className="min-w-0 space-y-4 md:space-y-6 animate-fade-in">

      {/* HEADER */}

      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">
            Achievements
          </h1>

          <p className="text-sm text-muted mt-1">
            Build habits, earn XP and unlock rewards.
          </p>
        </div>

        <button
          className="btn-secondary"
          onClick={load}
          disabled={refreshing}
        >
          <RefreshCw
            size={16}
            className={
              refreshing ? "animate-spin" : ""
            }
          />

          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-rose-500/10 text-rose-500 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {/* LEVEL CARD */}

      <section className="card min-w-0 p-3 md:p-8 relative overflow-hidden">

        <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />

        <div className="relative flex flex-wrap items-center gap-5">

          <div className="w-16 h-16 md:w-24 md:h-24 shrink-0 rounded-3xl bg-gradient-to-br from-amber-400 to-orange-600 flex flex-col items-center justify-center text-white shadow-lg">
            <Trophy size={30} />

            <span className="text-2xl font-bold">
              {profile.level}
            </span>
          </div>

          <div className="flex-1 min-w-0 break-words">
            <p className="text-sm text-amber-500 font-medium">
              Level {profile.level}
            </p>

            <h2 className="text-lg md:text-2xl font-bold mt-1">
              {getLevelTitle(profile.level)}
            </h2>

            <p className="text-muted text-sm mt-1">
              {profile.totalXP.toLocaleString()} total XP
            </p>
          </div>

          <Star
            size={36}
            className="hidden sm:block text-amber-500"
          />
        </div>

        <div className="mt-7">

          <div className="flex flex-wrap justify-between gap-2 text-xs md:text-sm mb-3">
            <span>
              Progress to Level {profile.level + 1}
            </span>

            <span className="text-amber-500 font-medium">
              {profile.levelXP}/{profile.nextLevelXP} XP
            </span>
          </div>

          <ProgressBar
            progress={profile.levelProgress}
          />

          <p className="text-xs text-muted mt-3">
            {profile.xpToNextLevel} XP remaining
            until your next level.
          </p>
        </div>
      </section>

      {/* STATISTICS */}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-3">

        <StatCard
          icon={Zap}
          label="Total XP"
          value={profile.totalXP}
          color="#f59e0b"
        />

        <StatCard
          icon={Medal}
          label="Badges Unlocked"
          value={`${profile.unlockedCount}/${profile.totalAchievements}`}
          color="#8b5cf6"
        />

        <StatCard
          icon={Flame}
          label="Longest Streak"
          value={`${profile.metrics.longestStreak} days`}
          color="#f97316"
        />

        <StatCard
          icon={Target}
          label="Perfect Days"
          value={profile.metrics.perfectDays}
          color="#22c55e"
        />

      </div>

      {/* XP BREAKDOWN */}

      <section className="card min-w-0 p-3 md:p-5">

        <h2 className="font-semibold flex items-center gap-2">
          <Zap
            size={19}
            className="hidden sm:block text-amber-500"
          />

          XP Breakdown
        </h2>

        <div className="mt-5 space-y-4">

          {[
            {
              label: "Habit Completions",
              value: profile.xpBreakdown.habits,
              color: "#22c55e",
            },
            {
              label: "Perfect Days",
              value: profile.xpBreakdown.perfectDays,
              color: "#3b82f6",
            },
            {
              label: "Social Challenges",
              value: profile.xpBreakdown.challenges,
              color: "#f97316",
            },
            {
              label: "Achievements",
              value: profile.xpBreakdown.achievements,
              color: "#8b5cf6",
            },
          ].map((item) => (
            <div key={item.label}>

              <div className="flex flex-wrap justify-between gap-2 text-xs md:text-sm mb-2">
                <span>{item.label}</span>

                <span className="font-medium">
                  {item.value} XP
                </span>
              </div>

              <ProgressBar
                progress={
                  profile.totalXP > 0
                    ? (item.value /
                        profile.totalXP) *
                      100
                    : 0
                }
                color={item.color}
              />

            </div>
          ))}

        </div>
      </section>

      {/* BADGE COLLECTION */}

      <section className="card min-w-0 p-3 md:p-5">

        <div className="flex justify-between items-center mb-4">

          <div>
            <h2 className="font-semibold">
              Badge Collection
            </h2>

            <p className="text-sm text-muted mt-1">
              {profile.unlockedCount} of{" "}
              {profile.totalAchievements} unlocked
            </p>
          </div>

          <span className="text-2xl font-bold text-amber-500">
            {collectionProgress}%
          </span>

        </div>

        <ProgressBar
          progress={collectionProgress}
        />

      </section>

      {/* CATEGORY FILTERS */}

      <div className="flex flex-wrap gap-2">

        {categories.map((item) => (
          <button
            key={item.key}
            onClick={() =>
              setCategory(item.key)
            }
            className={
              category === item.key
                ? "btn-primary"
                : "btn-secondary"
            }
          >
            {item.label}
          </button>
        ))}

      </div>

      {/* STATUS FILTERS */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <p className="text-sm text-muted">
          Showing {achievements.length} badges
        </p>

        <select
          className="input w-full sm:w-auto"
          value={filter}
          onChange={(event) =>
            setFilter(event.target.value)
          }
        >
          <option value="all">
            All Achievements
          </option>

          <option value="unlocked">
            Unlocked
          </option>

          <option value="locked">
            Locked
          </option>
        </select>

      </div>

      {/* ACHIEVEMENT GRID */}

      {achievements.length > 0 ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">

          {achievements.map((achievement) => (
            <AchievementCard
              key={achievement.key}
              achievement={achievement}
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
            No achievements found
          </h3>

          <p className="text-sm text-muted mt-2">
            Try changing your filters.
          </p>

        </div>
      )}

    </div>
  );
}