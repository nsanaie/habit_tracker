import { memo, useMemo } from "react";
import { addDays, fmt, fromKey, keyOf, monthShort, startOfWeek } from "../lib/dates";
import { dayInfo, heatLevel } from "../lib/stats";
import type { CompMap, Habit, PausePeriod } from "../lib/types";
import { HEAT, HEAT_PAUSED, P } from "../theme";

interface Cell {
  k: string;
  future: boolean;
  paused: boolean;
  level: number | null;
}

/**
 * GitHub-style heatmap. Memoized so the 1Y range (52×7 cells) doesn't
 * recompute on unrelated renders. Paused days render as a distinct
 * neutral dashed cell.
 */
export const Heatmap = memo(function Heatmap({
  habits,
  comps,
  pauses,
  weeks = 17,
  today,
}: {
  habits: Habit[];
  comps: CompMap;
  pauses: PausePeriod[];
  weeks?: number;
  today: string;
}) {
  const cols = useMemo(() => {
    const start = startOfWeek(fromKey(today));
    const out: { days: Cell[] }[] = [];
    for (let w = weeks - 1; w >= 0; w--) {
      const ws = addDays(start, -7 * w);
      const days: Cell[] = [];
      for (let i = 0; i < 7; i++) {
        const k = keyOf(addDays(ws, i));
        if (k > today) {
          days.push({ k, future: true, paused: false, level: null });
        } else {
          const info = dayInfo(habits, comps, k, pauses);
          days.push({ k, future: false, paused: info.paused, level: heatLevel(info.ratio) });
        }
      }
      out.push({ days });
    }
    return out;
  }, [habits, comps, pauses, weeks, today]);

  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex gap-1 mb-1.5" style={{ minWidth: weeks * 15 }}>
        {cols.map((c, i) => {
          const first = c.days.find((d) => fromKey(d.k).getDate() === 1);
          return (
            <div key={i} className="text-center" style={{ width: 11, fontSize: 9, color: P.faint }}>
              {first ? monthShort(first.k) : ""}
            </div>
          );
        })}
      </div>
      <div className="flex gap-1" style={{ minWidth: weeks * 15 }}>
        {cols.map((c, i) => (
          <div key={i} className="flex flex-col gap-1">
            {c.days.map((d) => (
              <div
                key={d.k}
                title={fmt(d.k)}
                className="rounded-sm"
                style={{
                  width: 11,
                  height: 11,
                  background: d.future ? "transparent" : d.paused ? HEAT_PAUSED : HEAT[d.level ?? 0],
                  border: d.future ? `1px dashed ${P.border}` : d.paused ? `1px dashed ${P.faint}` : "none",
                }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1.5 mt-3" style={{ color: P.faint, fontSize: 10 }}>
        Less
        {HEAT.map((c, i) => (
          <span key={i} className="rounded-sm inline-block" style={{ width: 10, height: 10, background: c }} />
        ))}
        More
      </div>
    </div>
  );
});
