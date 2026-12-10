import { useState, useEffect } from "react";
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
      if (!document.hidden && navigator.onLine) {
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
    <section className="card min-w-0 p-3 md:p-5 relative overflow-hidden">

      <div className="absolute -right-12 -top-12 w-44 h-44 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative flex items-center gap-3 md:gap-4">

        {/* Level badge */}
        <div className="w-12 h-12 md:w-16 md:h-16 shrink-0 rounded-xl md:rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 flex flex-col items-center justify-center text-white shadow-lg">

          <Trophy size={19} />

          <span className="text-sm md:text-base font-bold">
            {profile.level}
          </span>

        </div>

        {/* Progress details */}
        <div className="flex-1 min-w-0">

          <p className="text-[11px] md:text-xs text-muted">
            Your progress
          </p>

          <h2 className="text-lg md:text-xl font-bold">
            Level {profile.level}
          </h2>

          <div className="flex flex-wrap gap-x-2 gap-y-1 mt-1 text-[11px] md:text-xs">

            <span className="flex items-center gap-1 text-amber-500">
              <Zap size={13} />
              {profile.totalXP} XP
            </span>

            <span className="flex items-center gap-1 text-purple-500">
              <Medal size={13} />
              {profile.unlockedCount} badges
            </span>

          </div>

        </div>

        {/* Desktop achievements link */}
        <Link
          to="/achievements"
          className="btn-secondary hidden sm:inline-flex text-xs whitespace-nowrap"
        >
          View achievements
          <ArrowRight size={15} />
        </Link>

        {/* Compact mobile achievements link */}
        <Link
          to="/achievements"
          className="sm:hidden shrink-0 w-[44px] h-[44px] rounded-xl glass flex items-center justify-center text-amber-500"
          aria-label="View achievements"
        >
          <ArrowRight size={18} />
        </Link>

      </div>

      {/* XP progress */}
      <div className="mt-4 md:mt-5">

        <div className="flex justify-between gap-2 text-xs mb-2">

          <span className="text-muted">
            Next level
          </span>

          <span className="text-amber-500 font-medium">
            {profile.levelXP}/100 XP
          </span>

        </div>

        <div
          className="h-2 md:h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden"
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

        <p className="text-[11px] md:text-xs text-muted mt-2">
          {profile.xpToNextLevel} XP to Level{" "}
          {profile.level + 1}
        </p>

      </div>

    </section>
  );
}