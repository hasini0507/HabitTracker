import {
  useState,
  useEffect,
} from "react";

import { Link } from "react-router-dom";

import {
  Trophy,
  Zap,
  Medal,
  ArrowRight,
} from "lucide-react";

import {
  getGamification,
} from "../api/gamificationApi.js";

export default function DashboardXP() {
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    let active = true;
    let controller;

    const load = async () => {
      controller?.abort();

      const request = new AbortController();

      controller = request;

      try {
        const result = await getGamification(
          request.signal
        );

        if (active && !request.signal.aborted) {
          setProfile(result);
        }
      } catch (error) {
        if (!request.signal.aborted) {
          console.error(
            "Unable to load XP:",
            error.message
          );
        }
      }
    };

    const refresh = () => {
      if (
        !document.hidden &&
        navigator.onLine
      ) {
        load();
      }
    };

    load();

    const timer = setInterval(refresh, 30000);

    window.addEventListener("focus", refresh);

    window.addEventListener(
      "gamification-updated",
      refresh
    );

    return () => {
      active = false;

      controller?.abort();

      clearInterval(timer);

      window.removeEventListener(
        "focus",
        refresh
      );

      window.removeEventListener(
        "gamification-updated",
        refresh
      );
    };
  }, []);

  if (!profile) return null;

  return (
    <section className="card p-5 relative overflow-hidden">

      <div className="absolute -right-12 -top-12 w-44 h-44 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative flex flex-wrap items-center gap-4">

        <div className="w-16 h-16 shrink-0 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 flex flex-col items-center justify-center text-white shadow-lg">

          <Trophy size={23} />

          <span className="font-bold">
            {profile.level}
          </span>

        </div>

        <div className="flex-1">

          <p className="text-xs text-muted">
            Your progress
          </p>

          <h2 className="text-xl font-bold">
            Level {profile.level}
          </h2>

          <div className="flex flex-wrap gap-3 mt-1 text-xs">

            <span className="flex items-center gap-1 text-amber-500">
              <Zap size={14} />
              {profile.totalXP} XP
            </span>

            <span className="flex items-center gap-1 text-purple-500">
              <Medal size={14} />
              {profile.unlockedCount} badges
            </span>

          </div>

        </div>

        <Link
          to="/achievements"
          className="btn-secondary text-xs"
        >
          View achievements
          <ArrowRight size={15} />
        </Link>

      </div>

      <div className="mt-5">

        <div className="flex justify-between gap-2 text-xs mb-2">

          <span className="text-muted">
            Next level
          </span>

          <span className="text-amber-500 font-medium">
            {profile.levelXP}/100 XP
          </span>

        </div>

        <div
          className="h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden"
          role="progressbar"
          aria-label="Progress to next level"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={profile.levelProgress}
        >

          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-600 transition-all duration-500"
            style={{
              width: `${Math.max(
                0,
                Math.min(
                  100,
                  profile.levelProgress
                )
              )}%`,
            }}
          />

        </div>

        <p className="text-xs text-muted mt-2">
          {profile.xpToNextLevel} XP to Level{" "}
          {profile.level + 1}
        </p>

      </div>

    </section>
  );
}