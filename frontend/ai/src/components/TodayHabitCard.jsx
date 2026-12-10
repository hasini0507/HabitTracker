import {
  Check,
  Flame,
  Pencil,
  Trash2,
  Archive,
  MoreHorizontal,
} from "lucide-react";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { createPortal } from "react-dom";
import HabitIcon from "./HabitIcon.jsx";

export default function TodayHabitCard({
  habit,
  completed,
  onToggle,
  streak = 0,
  onEdit,
  onDelete,
  onArchive,
}) {
  const [menu, setMenu] = useState(false);

  const [pos, setPos] = useState({
    top: 0,
    left: 0,
  });

  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  useLayoutEffect(() => {
    if (!menu || !triggerRef.current || !menuRef.current) {
      return;
    }

    const rect =
      triggerRef.current.getBoundingClientRect();

    const menuRect =
      menuRef.current.getBoundingClientRect();

    const flipUp =
      rect.bottom + menuRect.height + 8 >
      window.innerHeight;

    const top = flipUp
      ? rect.top - menuRect.height - 4
      : rect.bottom + 4;

    setPos({
      top: Math.max(
        8,
        Math.min(
          top,
          window.innerHeight - menuRect.height - 8
        )
      ),

      left: Math.max(
        8,
        Math.min(
          rect.right - menuRect.width,
          window.innerWidth - menuRect.width - 8
        )
      ),
    });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;

    const close = () => setMenu(false);

    const handleKey = (event) => {
      if (event.key === "Escape") close();
    };

    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", handleKey);

    return () => {
      window.removeEventListener(
        "scroll",
        close,
        true
      );

      window.removeEventListener("resize", close);
      window.removeEventListener(
        "keydown",
        handleKey
      );
    };
  }, [menu]);

  return (
    <div
      className={`card min-w-0 p-2.5 md:p-4 flex items-center gap-2 md:gap-4 transition ${
        completed
          ? "ring-1 ring-brand-500/10 bg-brand-500/5 dark:bg-brand-500/3"
          : ""
      }`}
    >

      {/* Habit icon */}
      <div
        className="w-9 h-9 md:w-11 md:h-11 rounded-lg md:rounded-xl flex items-center justify-center shrink-0 overflow-hidden"
        style={{
          background: `${habit.color}26`,
          color: habit.color,
        }}
      >
        <HabitIcon icon={habit.icon} size={19} />
      </div>

      {/* Habit information */}
      <div className="flex-1 min-w-0">

        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0">

          <div className="min-w-0 font-medium text-sm md:text-base break-words sm:truncate">
            {habit.name}
          </div>

          {habit.category && (
            <span className="chip self-start sm:self-auto max-w-full sm:max-w-[42%] truncate text-[10px] md:text-xs">
              {habit.category}
            </span>
          )}

        </div>

        {habit.description && (
          <div className="text-xs md:text-sm text-muted line-clamp-2 md:truncate mt-1 break-words">
            {habit.description}
          </div>
        )}

        {/* Mobile streak */}
        {streak > 0 && (
          <div className="sm:hidden flex items-center gap-1 text-[10px] text-orange-500 mt-1">
            <Flame size={12} />
            {streak} day streak
          </div>
        )}

      </div>

      {/* Desktop streak */}
      <div className="hidden sm:flex shrink-0 items-center gap-1 text-sm text-soft">

        <Flame
          size={16}
          className={
            streak > 0
              ? "text-orange-500"
              : "text-faint"
          }
        />

        <span className="font-medium">
          {streak}
        </span>

      </div>

      {/* Habit options */}
      <div className="relative shrink-0">

        <button
          type="button"
          ref={triggerRef}
          className="w-[44px] h-[44px] rounded-lg flex items-center justify-center text-soft hover:bg-[var(--surface-hover)]"
          onClick={() => setMenu((m) => !m)}
          aria-label="Habit options"
          aria-expanded={menu}
        >
          <MoreHorizontal size={18} />
        </button>

        {menu &&
          createPortal(
            <>
              <div
                className="fixed inset-0 z-[100]"
                onClick={() => setMenu(false)}
              />

              <div
                ref={menuRef}
                className="fixed z-[110] glass-strong rounded-xl py-1 w-40 shadow-xl"
                style={{
                  top: pos.top,
                  left: pos.left,
                }}
              >

                <button
                  type="button"
                  className="w-full min-h-[44px] flex items-center gap-2 px-3 py-2 text-sm text-soft hover:bg-[var(--surface-hover)]"
                  onClick={() => {
                    setMenu(false);
                    onEdit();
                  }}
                >
                  <Pencil size={14} />
                  Edit
                </button>

                <button
                  type="button"
                  className="w-full min-h-[44px] flex items-center gap-2 px-3 py-2 text-sm text-soft hover:bg-[var(--surface-hover)]"
                  onClick={() => {
                    setMenu(false);
                    onArchive();
                  }}
                >
                  <Archive size={14} />
                  {habit.isArchived
                    ? "Unarchive"
                    : "Archive"}
                </button>

                <button
                  type="button"
                  className="w-full min-h-[44px] flex items-center gap-2 px-3 py-2 text-sm text-rose-500 hover:bg-rose-500/10"
                  onClick={() => {
                    setMenu(false);
                    onDelete();
                  }}
                >
                  <Trash2 size={14} />
                  Delete
                </button>

              </div>
            </>,
            document.body
          )}

      </div>

      {/* Completion button */}
      <button
        type="button"
        onClick={onToggle}
        className={`shrink-0 w-[44px] h-[44px] rounded-full flex items-center justify-center transition ${
          completed
            ? "bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-500/40 animate-pop"
            : "bg-brand-100 border-2 border-brand-400 text-brand-400 hover:text-brand-500"
        }`}
        aria-label={
          completed
            ? "Mark incomplete"
            : "Mark complete"
        }
        aria-pressed={completed}
      >
        <Check size={19} strokeWidth={3} />
      </button>

    </div>
  );
}