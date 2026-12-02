
import { useEffect, useRef, useState } from "react";

export default function NotificationBadge({
  count = 0,
  maxCount = 99,
  size = "sm",
  showZero = false,
  animate = true,
  className = "",
}) {
  const numericCount = Number(count);

  const safeCount = Number.isFinite(numericCount)
    ? Math.max(0, Math.floor(numericCount))
    : 0;

  const safeMax = Number.isFinite(Number(maxCount))
    ? Math.max(1, Math.floor(Number(maxCount)))
    : 99;

  const [isAnimating, setIsAnimating] =
    useState(false);

  const previousCount = useRef(safeCount);

  // Animate when new unread notifications arrive.
  useEffect(() => {
    const increased =
      safeCount > previousCount.current;

    previousCount.current = safeCount;

    if (!animate || !increased) {
      setIsAnimating(false);
      return;
    }

    setIsAnimating(true);

    const timer = window.setTimeout(() => {
      setIsAnimating(false);
    }, 900);

    return () => {
      window.clearTimeout(timer);
    };
  }, [safeCount, animate]);

  const sizeClasses = {
    xs: "min-w-[16px] h-4 px-1 text-[9px]",
    sm: "min-w-[20px] h-5 px-1.5 text-[10px]",
    md: "min-w-[24px] h-6 px-2 text-xs",
    lg: "min-w-[28px] h-7 px-2 text-sm",
  };

  if (safeCount === 0 && !showZero) {
    return null;
  }

  const displayCount =
    safeCount > safeMax
      ? `${safeMax}+`
      : safeCount;

  return (
    <span
      aria-label={`${safeCount} unread notification${
        safeCount === 1 ? "" : "s"
      }`}
      title={`${safeCount} unread notification${
        safeCount === 1 ? "" : "s"
      }`}
      className={`
        inline-flex
        items-center
        justify-center
        shrink-0
        rounded-full
        font-bold
        leading-none
        tabular-nums
        select-none
        transition-colors

        ${sizeClasses[size] || sizeClasses.sm}

        ${
          safeCount > 0
            ? "bg-orange-500 text-white shadow-sm shadow-orange-500/30"
            : "bg-gray-500/10 text-muted"
        }

        ${
          isAnimating
            ? "motion-safe:animate-bounce"
            : ""
        }

        ${className}
      `}
    >
      {displayCount}
    </span>
  );
}
