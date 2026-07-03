import { useMemo, useState } from "react";
import { catColor, deriveCategories } from "../lib/cats";
import { addDaysKey } from "../lib/dates";
import { dayInfo, formStats, habitStreak, heatLevel, isPausedOn } from "../lib/stats";
import type { Habit } from "../lib/types";
import { useApp } from "../store/useApp";
import { FONT, HEAT, HEAT_PAUSED, P } from "../theme";
import { FormDial } from "../components/FormDial";
import { Heatmap } from "../components/Heatmap";
import { CatDot } from "../components/ui";

type Scope = { type: "all" } | { type: "cat"; value: string } | { type: "habit"; value: string };

const TIMEFRAMES = [
  { label: "4W", days: 28 },
  { label: "3M", days: 91 },
  { label: "6M", days: 182 },
  { label: "1Y", days: 364 },
] as const;

/** 14-day mini strip for a single habit (paused days shown neutral) */
function Strip({ h, today }: { h: Habit; today: string }) {
  const { comps, pauses } = useApp();
  const cells = useMemo(() => {
    const out: { k: string; paused: boolean; level: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const k = addDaysKey(today, i - 13);
      const info = dayInfo([h], comps, k, pauses);
      out.push({ k, paused: info.paused, level: heatLevel(info.ratio) ?? 0 });
    }
    return out;
  }, [h, comps, pauses, today]);
  return (
    <div className="flex gap-1">
      {cells.map((c) => (
        <span
          key={c.k}
          className="rounded-sm"
          style={{ width: 7, height: 18, background: c.paused ? HEAT_PAUSED : HEAT[c.level], border: c.paused ? `1px dashed ${P.faint}` : "none" }}
        />
      ))}
    </div>
  );
}

export function FormView() {
  const { habits, comps, pauses, today } = useApp();
  const [scope, setScope] = useState<Scope>({ type: "all" });
  const [tf, setTf] = useState<number>(91);

  const categories = useMemo(() => deriveCategories(habits), [habits]);
  const active = useMemo(() => habits.filter((h) => !isPausedOn(h.id, today, pauses)), [habits, pauses, today]);

  const scoped = useMemo(() => {
    if (scope.type === "cat") return habits.filter((h) => h.category === scope.value);
    if (scope.type === "habit") return habits.filter((h) => h.id === scope.value);
    return habits;
  }, [scope, habits]);

  const fs = useMemo(() => formStats(scoped, comps, pauses, tf, today), [scoped, comps, pauses, tf, today]);

  const scopeLabel =
    scope.type === "all" ? "All habits" : scope.type === "cat" ? scope.value : (habits.find((h) => h.id === scope.value)?.name ?? "");
  const tfLabel = TIMEFRAMES.find((t) => t.days === tf)?.label ?? "3M";
  const scopeValue = scope.type === "all" ? "all" : `${scope.type}:${scope.value}`;
  const onScopeChange = (v: string) => {
    if (v === "all") setScope({ type: "all" });
    else {
      const idx = v.indexOf(":");
      const type = v.slice(0, idx) as "cat" | "habit";
      setScope({ type, value: v.slice(idx + 1) });
    }
  };

  return (
    <div className="px-4 pb-4">
      <div className="flex items-center gap-2 pt-3 pb-4">
        <div className="relative flex-1">
          <select
            value={scopeValue}
            onChange={(e) => onScopeChange(e.target.value)}
            className="w-full appearance-none rounded-xl px-4 py-3 outline-none"
            style={{ background: P.surface, color: P.text, border: `1px solid ${P.border}`, fontSize: 16 }}
            aria-label="Scope"
          >
            <option value="all">All habits</option>
            <optgroup label="Categories">
              {categories.map((c) => (
                <option key={c} value={`cat:${c}`}>
                  {c}
                </option>
              ))}
            </optgroup>
            <optgroup label="Habits">
              {habits.map((h) => (
                <option key={h.id} value={`habit:${h.id}`}>
                  {h.name}
                </option>
              ))}
            </optgroup>
          </select>
          <span
            className="absolute right-4 top-1/2 pointer-events-none"
            style={{ transform: "translateY(-60%)", color: P.faint, fontSize: 11 }}
          >
            ▾
          </span>
        </div>
        <div className="flex rounded-xl p-1 gap-0.5 shrink-0" style={{ background: P.surface, border: `1px solid ${P.border}` }}>
          {TIMEFRAMES.map((t) => (
            <button
              key={t.days}
              onClick={() => setTf(t.days)}
              className="px-2.5 py-2 rounded-lg text-xs transition-colors"
              style={{
                background: tf === t.days ? P.raised : "transparent",
                color: tf === t.days ? P.ice : P.faint,
                fontWeight: tf === t.days ? 600 : 400,
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col items-center py-2">
        <FormDial streak={fs.streak} rate={fs.rate} rangeLabel={tfLabel} />
        <div className="flex gap-8 mt-3 mb-2" style={{ fontSize: 11, color: P.dim }}>
          <span>
            Best in {tfLabel} · <span style={{ color: P.text, fontFamily: FONT, fontWeight: 600 }}>{fs.best}d</span>
          </span>
          <span>
            Scope · <span style={{ color: P.text }}>{scopeLabel}</span>
          </span>
        </div>
      </div>

      <div className="rounded-2xl p-4 mt-3" style={{ background: P.surface, border: `1px solid ${P.border}` }}>
        <div className="uppercase tracking-widest mb-3" style={{ fontSize: 10, color: P.faint }}>
          Last {tfLabel === "4W" ? "4 weeks" : tfLabel === "3M" ? "3 months" : tfLabel === "6M" ? "6 months" : "12 months"}
        </div>
        <Heatmap habits={scoped} comps={comps} pauses={pauses} weeks={Math.ceil(tf / 7)} today={today} />
      </div>

      {scope.type !== "habit" && (
        <div className="mt-5 flex flex-col gap-2">
          {scoped.map((h) => {
            const s = habitStreak(h, comps, pauses, today);
            return (
              <button
                key={h.id}
                onClick={() => setScope({ type: "habit", value: h.id })}
                className="flex items-center gap-3 px-4 py-3 rounded-2xl text-left"
                style={{ background: P.surface, border: `1px solid ${P.border}` }}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate" style={{ color: P.text, fontSize: 14 }}>
                    {h.name}
                  </div>
                  <div style={{ fontSize: 11, color: P.dim }}>
                    <CatDot color={catColor(categories, h.category)} />
                    {h.category}
                  </div>
                </div>
                <Strip h={h} today={today} />
                <div className="text-right shrink-0" style={{ width: 44 }}>
                  <div style={{ fontFamily: FONT, fontWeight: 600, color: s.n > 0 ? P.ice : P.faint, fontSize: 16 }}>{s.n}</div>
                  <div style={{ fontSize: 9, color: P.faint }}>{s.unit} streak</div>
                </div>
              </button>
            );
          })}
          {scoped.length === 0 && active.length === 0 && (
            <div className="text-center py-10" style={{ color: P.faint, fontSize: 13 }}>
              Nothing to chart yet.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
