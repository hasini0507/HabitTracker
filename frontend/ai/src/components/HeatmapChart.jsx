import { useMemo } from "react";
import { format, parseISO } from "date-fns";

const levelColor = (count, max) => {
  if (!count) return "var(--heat-0)";

  const ratio = count / Math.max(1, max);

  if (ratio < 0.25) return "var(--heat-1)";
  if (ratio < 0.5) return "var(--heat-2)";
  if (ratio < 0.85) return "var(--heat-3)";

  return "var(--heat-4)";
};

export default function HeatmapChart({
  data = [],
}) {
  const { cols, max } = useMemo(() => {
    if (!data.length) {
      return {
        cols: [],
        max: 0,
      };
    }

    const max = Math.max(
      ...data.map((d) => d.count)
    );

    const cols = [];
    let col = [];

    data.forEach((d, i) => {
      const dow = parseISO(d.date).getDay();
      const shifted = (dow + 6) % 7;

      if (i === 0) {
        for (let j = 0; j < shifted; j++) {
          col.push(null);
        }
      }

      col.push(d);

      if (shifted === 6) {
        cols.push(col);
        col = [];
      }
    });

    if (col.length) {
      while (col.length < 7) {
        col.push(null);
      }

      cols.push(col);
    }

    return { cols, max };
  }, [data]);

  const totalCount = data.reduce(
    (s, d) => s + d.count,
    0
  );

  return (
    <div className="card w-full min-w-0 max-w-full p-3 md:p-5">

      {/* Heading */}
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">

        <div className="min-w-0">

          <div className="text-sm font-medium">
            Consistency
          </div>

          <div className="text-[11px] md:text-xs text-muted mt-0.5">
            {totalCount} completions in the last 90 days
          </div>

        </div>

        {/* Heatmap legend */}
        <div className="flex items-center gap-1 text-[10px] md:text-xs text-muted">

          <span>Less</span>

          {[0, 0.2, 0.5, 0.8, 1].map((r, i) => (
            <span
              key={i}
              className="w-2.5 h-2.5 md:w-3 md:h-3 rounded-sm shrink-0"
              style={{
                background: levelColor(
                  r * (max || 1),
                  max || 1
                ),
              }}
            />
          ))}

          <span>More</span>

        </div>

      </div>

      {/* Responsive heatmap */}
      {cols.length > 0 ? (
        <div className="w-full min-w-0 max-w-full overflow-x-auto">

          <div
            className="grid gap-1 w-full max-w-[320px] mx-auto"
            style={{
              gridTemplateColumns:
                `repeat(${cols.length}, minmax(0, 1fr))`,
            }}
          >

            {cols.map((col, ci) => (
              <div
                key={ci}
                className="flex flex-col gap-1 min-w-0"
              >

                {col.map((d, ri) =>
                  d ? (
                    <div
                      key={ri}
                      className="w-full aspect-square rounded-sm transition-colors"
                      style={{
                        background: levelColor(
                          d.count,
                          max
                        ),
                      }}
                      title={`${format(
                        parseISO(d.date),
                        "MMM d, yyyy"
                      )} — ${d.count} completion${
                        d.count === 1 ? "" : "s"
                      }`}
                    />
                  ) : (
                    <div
                      key={ri}
                      className="w-full aspect-square"
                    />
                  )
                )}

              </div>
            ))}

          </div>

        </div>
      ) : (
        <div className="py-5 text-center text-xs text-muted">
          No activity recorded yet.
        </div>
      )}

    </div>
  );
}