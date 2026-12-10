import { useMemo } from "react";
import { format, parseISO, getDay } from "date-fns";

export default function ActivityHeatmap({ data = [] }) {
  const weeks = useMemo(() => {
    if (!data.length) return [];
    const cells = [...Array(getDay(parseISO(data[0].date))).fill(null), ...data];
    const result = [];
    for (let i = 0; i < cells.length; i += 7) result.push(cells.slice(i, i + 7));
    return result;
  }, [data]);
  function getColor(day) {
    if (!day || !day.count) return "var(--chip-bg)";
    if (day.rate <= 25) return "#fed7aa";
    if (day.rate <= 50) return "#fdba74";
    if (day.rate <= 75) return "#f97316";
    return "#c2410c";
  }
  return <div className="card w-full min-w-0 max-w-full p-3 md:p-5">
    <h2 className="font-semibold text-sm md:text-base">Activity Heatmap</h2>
    <p className="text-xs text-muted mt-1 mb-3 md:mb-5">Visualize your daily habit consistency.</p>
    {weeks.length ? <div className="w-full min-w-0 overflow-x-auto overscroll-x-contain pb-2" role="region" aria-label="Activity calendar" tabIndex={0}>
      <div className="flex gap-2 min-w-max [--cell:12px] md:[--cell:16px]">
        <div className="flex flex-col gap-1 text-[10px] text-muted shrink-0">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(day => <div key={day} className="h-[var(--cell)] flex items-center">{day}</div>)}</div>
        <div className="flex gap-1">{weeks.map((week,index) => <div key={index} className="flex flex-col gap-1 shrink-0">{week.map((day,dayIndex) => <div key={day?.date || dayIndex} className="w-[var(--cell)] h-[var(--cell)] rounded-sm" style={{background: day ? getColor(day) : "transparent"}} title={day ? `${format(parseISO(day.date), "MMM d, yyyy")}: ${day.count} completions (${day.rate}%)` : ""}/>)}</div>)}</div>
      </div>
    </div> : <p className="text-xs text-muted py-4">No activity recorded yet.</p>}
    <div className="flex flex-wrap items-center justify-end gap-1.5 mt-2"><span className="text-xs text-muted">Less</span>{["var(--chip-bg)","#fed7aa","#fdba74","#f97316","#c2410c"].map(color => <div key={color} className="w-3 h-3 rounded-sm shrink-0" style={{background:color}}/>)}<span className="text-xs text-muted">More</span></div>
  </div>;
}
