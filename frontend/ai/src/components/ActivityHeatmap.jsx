import { useMemo } from "react";
import { format, parseISO, getDay } from "date-fns";

export default function ActivityHeatmap({ data = [] }) {
  const weeks = useMemo(() => {
    if (!data.length) return [];

    const cells = [
      ...Array(getDay(parseISO(data[0].date))).fill(null),
      ...data,
    ];

    const result = [];

    for (let i = 0; i < cells.length; i += 7) {
      result.push(cells.slice(i, i + 7));
    }

    return result;
  }, [data]);

  function getColor(day) {
    if (!day || !day.count) return "var(--chip-bg)";
    if (day.rate <= 25) return "#fed7aa";
    if (day.rate <= 50) return "#fdba74";
    if (day.rate <= 75) return "#f97316";
    return "#c2410c";
  }

  return (
    <div className="card p-5">
      <h2 className="font-semibold">Activity Heatmap</h2>

      <p className="text-xs text-muted mt-1 mb-5">
        Visualize your daily habit consistency.
      </p>

      <div className="overflow-x-auto pb-3">
        <div className="flex gap-2 min-w-max">
          <div className="flex flex-col gap-1 text-[10px] text-muted">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
              (day) => (
                <div key={day} className="h-4 flex items-center">
                  {day}
                </div>
              )
            )}
          </div>

          <div className="flex gap-1">
            {weeks.map((week, index) => (
              <div key={index} className="flex flex-col gap-1">
                {week.map((day, dayIndex) => (
                  <div
                    key={day?.date || dayIndex}
                    className="w-4 h-4 rounded-sm"
                    style={{
                      background: day
                        ? getColor(day)
                        : "transparent",
                    }}
                    title={
                      day
                        ? `${format(
                            parseISO(day.date),
                            "MMM d, yyyy"
                          )}: ${day.count} completions (${day.rate}%)`
                        : ""
                    }
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-1.5 mt-3">
        <span className="text-xs text-muted">Less</span>

        {[
          "var(--chip-bg)",
          "#fed7aa",
          "#fdba74",
          "#f97316",
          "#c2410c",
        ].map((color) => (
          <div
            key={color}
            className="w-3 h-3 rounded-sm"
            style={{ background: color }}
          />
        ))}

        <span className="text-xs text-muted">More</span>
      </div>
    </div>
  );
}