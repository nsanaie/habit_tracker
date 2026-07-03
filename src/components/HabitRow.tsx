import { memo } from "react";
import { Check, StickyNote } from "lucide-react";
import { P, PRIORITY } from "../theme";
import { CatDot } from "./ui";
import type { Habit } from "../lib/types";

/**
 * Today-view row: multi-circle tap target for N×/day habits (tap cycles
 * count, full → resets to 0); weekly habits show one circle + x/target
 * this wk.
 */
export const HabitRow = memo(function HabitRow({
  h,
  count,
  weekCount,
  done,
  note,
  color,
  onToggle,
  onNote,
}: {
  h: Habit;
  count: number;
  weekCount: number | null;
  done: boolean;
  note: string;
  color: string;
  onToggle: (h: Habit) => void;
  onNote: (h: Habit) => void;
}) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-3.5 rounded-2xl"
      style={{
        background: P.surface,
        border: `1px solid ${done ? "transparent" : P.border}`,
        opacity: done ? 0.62 : 1,
        transition: "opacity 200ms",
      }}
    >
      <button onClick={() => onToggle(h)} aria-label={`Mark ${h.name}`} className="flex items-center gap-1.5 shrink-0 py-1">
        {Array.from({ length: h.freq.per === "day" ? h.freq.target : 1 }).map((_, i) => {
          const filled = h.freq.per === "day" ? i < count : count > 0;
          return (
            <span
              key={i}
              className="flex items-center justify-center rounded-full"
              style={{
                width: 26,
                height: 26,
                border: `1.5px solid ${filled ? P.ice : P.faint}`,
                background: filled ? P.ice : "transparent",
                transition: "all 150ms",
              }}
            >
              {filled && <Check size={15} color="#0B0D11" strokeWidth={3} />}
            </span>
          );
        })}
      </button>
      <div className="min-w-0 flex-1">
        <div
          className="truncate"
          style={{ color: P.text, fontSize: 15, textDecoration: done ? "line-through" : "none", textDecorationColor: P.faint }}
        >
          {h.name}
        </div>
        <div className="flex items-center gap-2 mt-0.5" style={{ fontSize: 11, color: P.dim }}>
          <span>
            <CatDot color={color} />
            {h.category}
          </span>
          <span style={{ color: PRIORITY[h.priority].color }}>· {PRIORITY[h.priority].label}</span>
          {h.freq.per === "week" && weekCount !== null && (
            <span style={{ color: weekCount >= h.freq.target ? P.ice : P.faint }}>
              {weekCount}/{h.freq.target} this wk
            </span>
          )}
          {h.freq.per === "day" && h.freq.target > 1 && (
            <span style={{ color: P.faint }}>
              {count}/{h.freq.target} today
            </span>
          )}
        </div>
      </div>
      <button onClick={() => onNote(h)} aria-label="Add note" className="p-2 shrink-0">
        <StickyNote size={17} color={note ? P.ice : P.faint} fill={note ? P.ice : "none"} fillOpacity={note ? 0.25 : 0} />
      </button>
    </div>
  );
});
