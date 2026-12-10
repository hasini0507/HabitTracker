import {
  todayKey,
  weekKeys,
} from "../utils/dateHelpers.js";

import { Check } from "lucide-react";
import HabitIcon from "./HabitIcon.jsx";

export default function WeeklyGrid({
  habits,
  logsByHabit,
  days: customDays,
  onToggle,
}) {
  const days = customDays || weekKeys();
  const currentDateKey = todayKey();

  const gridStyle = {
    gridTemplateColumns:
      `minmax(100px, 1.5fr) repeat(${days.length}, minmax(44px, 1fr))`,
  };

  if (!habits.length) {
    return (
      <div className="card p-4 md:p-6 text-center text-muted text-sm">
        Create a habit to see your weekly grid.
      </div>
    );
  }

  return (
    <div className="card w-full min-w-0 max-w-full p-3 md:p-5">

      {/* Independent horizontal scrolling */}
      <div
        className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain"
        role="region"
        aria-label="Weekly habit tracker"
        tabIndex={0}
      >

        <div
          style={{
            minWidth: `${100 + days.length * 48}px`,
          }}
        >

          {/* Day headings */}
          <div
            className="grid gap-1 md:gap-2 items-center mb-2"
            style={gridStyle}
          >

            <div className="text-[10px] md:text-xs font-medium text-muted uppercase tracking-wider">
              Habit
            </div>

            {days.map((d) => (
              <div
                key={d.key}
                className={`text-center text-[11px] md:text-xs font-medium ${
                  d.key === currentDateKey
                    ? "text-brand-600 dark:text-brand-300"
                    : "text-muted"
                }`}
              >
                <div>{d.label}</div>
                <div className="text-faint">
                  {d.short}
                </div>
              </div>
            ))}

          </div>

          {/* Habit rows */}
          {habits.map((h) => {
            const done = new Set(
              logsByHabit[h._id] || []
            );

            return (
              <div
                key={h._id}
                className="grid gap-1 md:gap-2 items-center py-1.5 md:py-2 border-t divider"
                style={gridStyle}
              >

                <div className="flex items-center gap-1.5 md:gap-2 min-w-0">

                  <span
                    className="w-6 h-6 md:w-7 md:h-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      background: `${h.color}26`,
                      color: h.color,
                    }}
                  >
                    <HabitIcon
                      icon={h.icon}
                      size={14}
                    />
                  </span>

                  <span className="text-xs md:text-sm min-w-0 break-words">
                    {h.name}
                  </span>

                </div>

                {days.map((d) => {
                  const isDone = done.has(d.key);
                  const future =
                    d.key > currentDateKey;

                  return (
                    <div
                      key={d.key}
                      className="flex items-center justify-center"
                    >

                      <button
                        type="button"
                        disabled={future || !onToggle}
                        onClick={() =>
                          onToggle?.(
                            h,
                            d.key,
                            isDone
                          )
                        }
                        className="w-[44px] h-[44px] flex items-center justify-center rounded-lg"
                        aria-label={`${h.name}, ${d.key}, ${
                          isDone
                            ? "completed"
                            : "not completed"
                        }`}
                        aria-pressed={isDone}
                      >

                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center transition ${
                            isDone
                              ? "text-white shadow-md"
                              : "text-faint"
                          }`}
                          style={
                            isDone
                              ? {
                                  background: h.color,
                                  boxShadow: `0 4px 12px ${h.color}55`,
                                }
                              : {
                                  background:
                                    "var(--chip-bg)",
                                }
                          }
                        >
                          {isDone && (
                            <Check
                              size={13}
                              strokeWidth={3}
                            />
                          )}
                        </span>

                      </button>

                    </div>
                  );
                })}

              </div>
            );
          })}

        </div>

      </div>

      <p className="sm:hidden text-[10px] text-muted text-center mt-2">
        Swipe horizontally to view all days
      </p>

    </div>
  );
}