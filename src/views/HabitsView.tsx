import { useMemo } from "react";
import { Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { catColor, deriveCategories } from "../lib/cats";
import { isPausedOn } from "../lib/stats";
import { useApp } from "../store/useApp";
import * as actions from "../store/store";
import { FONT, P, PRIORITY } from "../theme";
import { CatDot } from "../components/ui";
import type { SheetState } from "../App";

export function HabitsView({ setSheet }: { setSheet: (s: SheetState) => void }) {
  const { habits, pauses, today, userEmail, demo } = useApp();
  const categories = useMemo(() => deriveCategories(habits), [habits]);
  const pausedNow = (hid: string) => isPausedOn(hid, today, pauses);
  const allPaused = habits.length > 0 && habits.every((h) => pausedNow(h.id));

  const removeHabit = (hid: string) => {
    if (window.confirm("Delete this habit and its history?")) actions.deleteHabit(hid);
  };

  return (
    <div className="px-4 pb-4">
      <div className="flex items-center justify-between pt-3 pb-4">
        <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 17, color: P.text }}>Habits</div>
        <button
          onClick={() => (allPaused ? actions.resumeAll() : actions.pauseAll())}
          className="text-xs px-3 py-1.5 rounded-full"
          style={{ background: P.raised, color: P.dim, border: `1px solid ${P.border}` }}
        >
          {allPaused ? "Resume all" : "Pause all (trip)"}
        </button>
      </div>
      <div className="flex flex-col gap-2">
        {habits.map((h) => {
          const paused = pausedNow(h.id);
          return (
            <div
              key={h.id}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl"
              style={{ background: P.surface, border: `1px solid ${P.border}`, opacity: paused ? 0.55 : 1 }}
            >
              <div className="min-w-0 flex-1">
                <div className="truncate" style={{ color: P.text, fontSize: 14 }}>
                  {h.name}
                </div>
                <div style={{ fontSize: 11, color: P.dim }}>
                  <CatDot color={catColor(categories, h.category)} />
                  {h.category} · {h.freq.target}× / {h.freq.per} ·{" "}
                  <span style={{ color: PRIORITY[h.priority].color }}>{PRIORITY[h.priority].label}</span>
                  {paused && <span> · paused</span>}
                </div>
              </div>
              <button
                onClick={() => (paused ? actions.resumeHabit(h.id) : actions.pauseHabit(h.id))}
                className="p-2"
                aria-label={paused ? "Resume" : "Pause"}
              >
                {paused ? <Play size={16} color={P.ice} /> : <Pause size={16} color={P.dim} />}
              </button>
              <button onClick={() => setSheet({ type: "edit", habit: h })} className="p-2" aria-label="Edit">
                <Pencil size={15} color={P.dim} />
              </button>
              <button onClick={() => removeHabit(h.id)} className="p-2" aria-label="Delete">
                <Trash2 size={15} color={P.faint} />
              </button>
            </div>
          );
        })}
      </div>
      <button
        onClick={() => setSheet({ type: "create" })}
        className="w-full mt-4 py-3.5 rounded-2xl flex items-center justify-center gap-2"
        style={{ background: P.ice, color: "#0B0D11", fontWeight: 600, fontSize: 14 }}
      >
        <Plus size={17} strokeWidth={2.5} /> New habit
      </button>

      <div className="mt-8 text-center" style={{ fontSize: 11, color: P.faint }}>
        {demo ? (
          <span>Demo mode — configure Supabase to sync.</span>
        ) : (
          userEmail && (
            <span>
              {userEmail} ·{" "}
              <button onClick={() => void actions.signOut()} style={{ color: P.dim, textDecoration: "underline" }}>
                Sign out
              </button>
            </span>
          )
        )}
      </div>
    </div>
  );
}
