import { useMemo } from "react";
import { ChevronLeft, ChevronRight, Pause } from "lucide-react";
import { addDaysKey, fmt, fromKey, keyOf, addDays, startOfWeek } from "../lib/dates";
import { catColor, deriveCategories } from "../lib/cats";
import { dayRatio, getC, getNote, isPausedOn } from "../lib/stats";
import type { Habit } from "../lib/types";
import * as actions from "../store/store";
import { useApp } from "../store/useApp";
import { AMBER, FONT, P } from "../theme";
import { HabitRow } from "../components/HabitRow";
import type { SheetState } from "../App";

const prioOrder = { high: 0, medium: 1, low: 2 } as const;

export function TodayView({
  selKey,
  setSelKey,
  setSheet,
}: {
  selKey: string;
  setSelKey: (k: string) => void;
  setSheet: (s: SheetState) => void;
}) {
  const { habits, comps, pauses, today } = useApp();
  const isToday = selKey === today;
  const categories = useMemo(() => deriveCategories(habits), [habits]);

  const active = habits.filter((h) => selKey >= h.createdKey && !isPausedOn(h.id, selKey, pauses));
  const paused = habits.filter((h) => selKey >= h.createdKey && isPausedOn(h.id, selKey, pauses));

  const wkStart = startOfWeek(fromKey(selKey));
  const weekCount = (h: Habit) => {
    let c = 0;
    for (let i = 0; i < 7; i++) c += getC(comps, h.id, keyOf(addDays(wkStart, i)));
    return c;
  };
  const rowDone = (h: Habit) =>
    h.freq.per === "day" ? getC(comps, h.id, selKey) >= h.freq.target : weekCount(h) >= h.freq.target;

  const sortedActive = [...active].sort((a, b) => {
    const d = Number(rowDone(a)) - Number(rowDone(b));
    if (d !== 0) return d;
    return prioOrder[a.priority] - prioOrder[b.priority];
  });

  const ratio = dayRatio(habits, comps, selKey, pauses) ?? 0;

  return (
    <div className="px-4 pb-4">
      <div className="flex items-center justify-between pt-2 pb-3">
        <button onClick={() => setSelKey(addDaysKey(selKey, -1))} className="p-2 -ml-2" aria-label="Previous day">
          <ChevronLeft size={20} color={P.dim} />
        </button>
        <div className="text-center">
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 17, color: P.text }}>
            {isToday ? "Today" : fmt(selKey)}
          </div>
          <div style={{ fontSize: 11, color: P.faint }}>{isToday ? fmt(selKey) : "editing a past day"}</div>
        </div>
        <button
          onClick={() => setSelKey(addDaysKey(selKey, 1))}
          disabled={isToday}
          className="p-2 -mr-2"
          style={{ opacity: isToday ? 0.25 : 1 }}
          aria-label="Next day"
        >
          <ChevronRight size={20} color={P.dim} />
        </button>
      </div>

      {!isToday && (
        <button
          onClick={() => setSelKey(today)}
          className="w-full mb-3 py-2 rounded-xl text-xs"
          style={{ background: AMBER.bg, color: AMBER.text, border: `1px solid ${AMBER.border}` }}
        >
          Backfilling {fmt(selKey)} — tap to return to today
        </button>
      )}

      <div className="h-1 rounded-full mb-5" style={{ background: P.raised }}>
        <div
          className="h-1 rounded-full"
          style={{
            width: `${Math.round(ratio * 100)}%`,
            background: `linear-gradient(90deg, ${P.iceDeep}, ${P.iceBright})`,
            transition: "width 300ms",
          }}
        />
      </div>

      <div className="flex flex-col gap-2.5">
        {sortedActive.map((h) => (
          <HabitRow
            key={h.id}
            h={h}
            count={getC(comps, h.id, selKey)}
            weekCount={h.freq.per === "week" ? weekCount(h) : null}
            done={rowDone(h)}
            note={getNote(comps, h.id, selKey)}
            color={catColor(categories, h.category)}
            onToggle={(hh) => actions.toggle(hh, selKey)}
            onNote={(hh) => setSheet({ type: "note", habit: hh, k: selKey })}
          />
        ))}
        {active.length === 0 && (
          <div className="text-center py-14" style={{ color: P.faint, fontSize: 13 }}>
            {paused.length
              ? "Everything is paused. Resume habits from the Habits tab."
              : "No habits yet. Create your first one below."}
          </div>
        )}
      </div>

      {paused.length > 0 && (
        <div className="mt-6">
          <div className="uppercase tracking-widest mb-2" style={{ fontSize: 10, color: P.faint }}>
            Paused
          </div>
          <div className="flex flex-col gap-2">
            {paused.map((h) => (
              <div key={h.id} className="flex items-center gap-3 px-4 py-3 rounded-2xl" style={{ background: P.surface, opacity: 0.45 }}>
                <Pause size={15} color={P.faint} />
                <span className="flex-1 truncate" style={{ color: P.dim, fontSize: 14 }}>
                  {h.name}
                </span>
                <button onClick={() => actions.resumeHabit(h.id)} style={{ color: P.ice, fontSize: 12 }}>
                  Resume
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
