import { useState, useMemo } from "react";
import {
  Plus, StickyNote, Pause, Play, Pencil, Trash2, Activity,
  CheckCircle2, ListTodo, ChevronLeft, ChevronRight, X, Check,
} from "lucide-react";

/* ================= palette / tokens ================= */
const P = {
  bg: "#0B0D11",
  surface: "#12151B",
  raised: "#191E26",
  border: "#242A35",
  text: "#E9EDF2",
  dim: "#8A93A0",
  faint: "#59626F",
  ice: "#A7D3E8",
  iceBright: "#D6F0FC",
  iceDeep: "#5E93AE",
};
const HEAT = ["#171B22", "#1C3140", "#265167", "#357A97", "#67B5D6", "#C4EAF9"];
const PRIORITY = {
  high: { label: "High", color: "#E0938F" },
  medium: { label: "Med", color: "#D9BC85" },
  low: { label: "Low", color: "#77818F" },
};
const CAT_COLORS = ["#A7D3E8", "#A9D8B8", "#D8B8D9", "#C9C3E8", "#E8C9A7", "#B8D9D3"];
const FONT = "'Space Grotesk', system-ui, sans-serif";

/* ================= date helpers (device-local time = source of truth for "today") ================= */
const pad = (n) => String(n).padStart(2, "0");
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const todayKey = () => keyOf(new Date());
const startOfWeek = (d) => { const x = new Date(d); const dow = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dow); x.setHours(0, 0, 0, 0); return x; };
const fmt = (k) => fromKey(k).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

/* ================= seed data ================= */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DAYS_BACK = 130;
const createdKey = keyOf(addDays(new Date(), -DAYS_BACK));

const SEED_HABITS = [
  { id: "h1", name: "Lift", category: "Fitness", priority: "high", freq: { per: "week", target: 5 }, createdKey, paused: false, adhere: 0.78 },
  { id: "h2", name: "Zone 2 cardio", category: "Fitness", priority: "medium", freq: { per: "week", target: 3 }, createdKey, paused: false, adhere: 0.45 },
  { id: "h3", name: "Skincare AM + PM", category: "Skincare", priority: "medium", freq: { per: "day", target: 2 }, createdKey, paused: false, adhere: 0.82 },
  { id: "h4", name: "Creatine", category: "Diet", priority: "high", freq: { per: "day", target: 1 }, createdKey, paused: false, adhere: 0.9 },
  { id: "h5", name: "Hit protein target", category: "Diet", priority: "high", freq: { per: "day", target: 1 }, createdKey, paused: false, adhere: 0.75 },
  { id: "h6", name: "Read 10 pages", category: "Mind", priority: "low", freq: { per: "day", target: 1 }, createdKey, paused: false, adhere: 0.55 },
];

function seedCompletions(habits) {
  const rnd = mulberry32(42);
  const comps = {};
  const today = new Date();
  habits.forEach((h) => {
    comps[h.id] = {};
    for (let i = DAYS_BACK; i >= 1; i--) {
      const k = keyOf(addDays(today, -i));
      if (h.freq.per === "day") {
        let n = 0;
        for (let c = 0; c < h.freq.target; c++) if (rnd() < h.adhere) n++;
        if (n > 0) comps[h.id][k] = { n };
      } else {
        // weekly: probability tuned so ~adhere of weeks hit target
        const p = (h.freq.target / 7) * (0.6 + h.adhere * 0.55);
        if (rnd() < p) comps[h.id][k] = { n: 1 };
      }
    }
  });
  // a couple of notes so the note state is visible
  const y = keyOf(addDays(today, -1));
  if (comps.h1[y]) comps.h1[y].note = "Push day — hit a bench PR, shoulder felt fine.";
  return comps;
}

/* ================= stats ================= */
const getC = (comps, hid, k) => (comps[hid] && comps[hid][k] ? comps[hid][k].n || 0 : 0);
const getNote = (comps, hid, k) => (comps[hid] && comps[hid][k] ? comps[hid][k].note || "" : "");

function habitStreak(h, comps) {
  const t = h.freq.target;
  if (h.freq.per === "day") {
    let s = 0;
    if (getC(comps, h.id, todayKey()) >= t) s = 1;
    let d = addDays(new Date(), -1);
    for (let i = 0; i < 400; i++) {
      const k = keyOf(d);
      if (k < h.createdKey) break;
      if (getC(comps, h.id, k) >= t) { s++; d = addDays(d, -1); } else break;
    }
    return { n: s, unit: "day" };
  }
  const wkCount = (start) => { let c = 0; for (let i = 0; i < 7; i++) c += getC(comps, h.id, keyOf(addDays(start, i))); return c; };
  let s = 0;
  const ws = startOfWeek(new Date());
  if (wkCount(ws) >= t) s = 1;
  let prev = addDays(ws, -7);
  for (let i = 0; i < 60; i++) {
    if (keyOf(addDays(prev, 6)) < h.createdKey) break;
    if (wkCount(prev) >= t) { s++; prev = addDays(prev, -7); } else break;
  }
  return { n: s, unit: "week" };
}

// ratio of due targets completed for a set of habits on a given day (null = nothing due)
function dayRatio(habits, comps, k) {
  let due = 0, done = 0;
  habits.forEach((h) => {
    if (k < h.createdKey) return;
    const t = h.freq.target;
    if (h.freq.per === "day") { due += t; done += Math.min(getC(comps, h.id, k), t); }
    else { due += t / 7; done += getC(comps, h.id, k); }
  });
  if (due === 0) return null;
  return Math.min(1, done / due);
}

const IN_FORM = 0.8;
function formStats(habits, comps, windowDays = 30) {
  // streak of consecutive "in form" days (>= 80% of due targets) — always current, not window-bound
  let streak = 0;
  const tRatio = dayRatio(habits, comps, todayKey());
  if (tRatio !== null && tRatio >= IN_FORM) streak = 1;
  let d = addDays(new Date(), -1);
  for (let i = 0; i < 400; i++) {
    const r = dayRatio(habits, comps, keyOf(d));
    if (r !== null && r >= IN_FORM) { streak++; d = addDays(d, -1); } else break;
  }
  // best streak + consistency rate within the selected window
  let best = 0, run = 0, sum = 0, cnt = 0;
  for (let i = windowDays - 1; i >= 0; i--) {
    const k = keyOf(addDays(new Date(), -i));
    const r = dayRatio(habits, comps, k);
    if (r !== null && r >= IN_FORM) { run++; best = Math.max(best, run); } else run = 0;
    if (r !== null) { sum += r; cnt++; }
  }
  return { streak, best: Math.max(best, run), rate: cnt ? sum / cnt : 0 };
}

function heatLevel(r) {
  if (r === null) return null;
  if (r <= 0) return 0;
  return Math.max(1, Math.round(r * 5));
}

/* ================= small components ================= */
const Chip = ({ children, active, onClick, color }) => (
  <button
    onClick={onClick}
    className="px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors"
    style={{
      background: active ? (color || P.ice) : P.raised,
      color: active ? "#0B0D11" : P.dim,
      border: `1px solid ${active ? "transparent" : P.border}`,
      fontWeight: active ? 600 : 400,
    }}
  >
    {children}
  </button>
);

const CatDot = ({ color }) => (
  <span className="inline-block w-1.5 h-1.5 rounded-full mr-1.5" style={{ background: color }} />
);

function Heatmap({ habits, comps, weeks = 17 }) {
  const today = todayKey();
  const start = startOfWeek(new Date());
  const cols = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const ws = addDays(start, -7 * w);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const k = keyOf(addDays(ws, i));
      days.push({ k, future: k > today, level: k > today ? null : heatLevel(dayRatio(habits, comps, k)) });
    }
    cols.push({ ws, days });
  }
  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex gap-1 mb-1.5" style={{ minWidth: weeks * 15 }}>
        {cols.map((c, i) => {
          const first = c.days.find((d) => fromKey(d.k).getDate() === 1);
          return (
            <div key={i} className="text-center" style={{ width: 11, fontSize: 9, color: P.faint }}>
              {first ? fromKey(first.k).toLocaleDateString(undefined, { month: "short" }).slice(0, 3) : ""}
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
                title={`${fmt(d.k)}`}
                className="rounded-sm"
                style={{
                  width: 11, height: 11,
                  background: d.future ? "transparent" : HEAT[d.level ?? 0],
                  border: d.future ? `1px dashed ${P.border}` : "none",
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
}

function FormDial({ streak, rate, rangeLabel }) {
  const R = 62, C = 2 * Math.PI * R;
  return (
    <div className="relative flex items-center justify-center" style={{ width: 168, height: 168 }}>
      <svg width="168" height="168" className="absolute" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="84" cy="84" r={R} fill="none" stroke={P.raised} strokeWidth="5" />
        <circle
          cx="84" cy="84" r={R} fill="none"
          stroke="url(#iceGrad)" strokeWidth="5" strokeLinecap="round"
          strokeDasharray={`${C * rate} ${C}`}
          style={{ transition: "stroke-dasharray 600ms ease" }}
        />
        <defs>
          <linearGradient id="iceGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={P.iceDeep} />
            <stop offset="100%" stopColor={P.iceBright} />
          </linearGradient>
        </defs>
      </svg>
      <div className="text-center">
        <div style={{ fontFamily: FONT, fontSize: 44, fontWeight: 600, color: P.text, lineHeight: 1 }}>{streak}</div>
        <div className="mt-1 uppercase tracking-widest" style={{ fontSize: 9, color: P.dim }}>day form streak</div>
        <div className="mt-0.5" style={{ fontSize: 10, color: P.faint }}>{Math.round(rate * 100)}% · {rangeLabel}</div>
      </div>
    </div>
  );
}

/* ================= main app ================= */
export default function App() {
  const [habits, setHabits] = useState(SEED_HABITS);
  const [comps, setComps] = useState(() => seedCompletions(SEED_HABITS));
  const [categories, setCategories] = useState(["Fitness", "Diet", "Skincare", "Mind"]);
  const [view, setView] = useState("today");
  const [selKey, setSelKey] = useState(todayKey());
  const [scope, setScope] = useState({ type: "all" }); // all | cat | habit
  const [tf, setTf] = useState(91); // timeframe in days
  const [sheet, setSheet] = useState(null); // {type:'create'} | {type:'edit',habit} | {type:'note',habit,k}

  const catColor = (name) => CAT_COLORS[Math.max(0, categories.indexOf(name)) % CAT_COLORS.length];
  const isToday = selKey === todayKey();

  /* ---- mutations ---- */
  const setCount = (hid, k, n) =>
    setComps((c) => ({ ...c, [hid]: { ...(c[hid] || {}), [k]: { ...((c[hid] || {})[k] || {}), n } } }));

  const toggle = (h, k) => {
    const cur = getC(comps, h.id, k);
    if (h.freq.per === "day") setCount(h.id, k, cur >= h.freq.target ? 0 : cur + 1);
    else setCount(h.id, k, cur > 0 ? 0 : 1);
  };

  const saveNote = (hid, k, note) =>
    setComps((c) => ({ ...c, [hid]: { ...(c[hid] || {}), [k]: { ...((c[hid] || {})[k] || { n: 0 }), note } } }));

  const saveHabit = (data, editingId) => {
    if (!categories.includes(data.category)) setCategories((cs) => [...cs, data.category]);
    if (editingId) setHabits((hs) => hs.map((h) => (h.id === editingId ? { ...h, ...data } : h)));
    else setHabits((hs) => [...hs, { ...data, id: "h" + Date.now(), createdKey: todayKey(), paused: false }]);
    setSheet(null);
  };

  const togglePause = (hid) => setHabits((hs) => hs.map((h) => (h.id === hid ? { ...h, paused: !h.paused } : h)));
  const pauseAll = (val) => setHabits((hs) => hs.map((h) => ({ ...h, paused: val })));
  const removeHabit = (hid) => { if (window.confirm("Delete this habit and its history?")) setHabits((hs) => hs.filter((h) => h.id !== hid)); };

  /* ---- derived ---- */
  const active = habits.filter((h) => !h.paused);
  const paused = habits.filter((h) => h.paused);
  const scoped = useMemo(() => {
    if (scope.type === "cat") return active.filter((h) => h.category === scope.value);
    if (scope.type === "habit") return active.filter((h) => h.id === scope.value);
    return active;
  }, [scope, habits]);

  const todayRatio = dayRatio(active, comps, selKey) ?? 0;
  const fs = useMemo(() => formStats(scoped, comps, tf), [scoped, comps, tf]);
  const wkStart = startOfWeek(fromKey(selKey));
  const weekCount = (h) => { let c = 0; for (let i = 0; i < 7; i++) c += getC(comps, h.id, keyOf(addDays(wkStart, i))); return c; };

  const prioOrder = { high: 0, medium: 1, low: 2 };
  const rowDone = (h) => (h.freq.per === "day" ? getC(comps, h.id, selKey) >= h.freq.target : weekCount(h) >= h.freq.target);
  const sortedActive = [...active].sort((a, b) => {
    const d = Number(rowDone(a)) - Number(rowDone(b));
    if (d !== 0) return d;
    return prioOrder[a.priority] - prioOrder[b.priority];
  });

  /* ---- habit row (Today) ---- */
  const HabitRow = ({ h }) => {
    const c = getC(comps, h.id, selKey);
    const note = getNote(comps, h.id, selKey);
    const done = rowDone(h);
    const wk = h.freq.per === "week" ? weekCount(h) : null;
    return (
      <div
        className="flex items-center gap-3 px-4 py-3.5 rounded-2xl"
        style={{ background: P.surface, border: `1px solid ${done ? "transparent" : P.border}`, opacity: done ? 0.62 : 1, transition: "opacity 200ms" }}
      >
        <button onClick={() => toggle(h, selKey)} aria-label={`Mark ${h.name}`} className="flex items-center gap-1.5 shrink-0 py-1">
          {Array.from({ length: h.freq.per === "day" ? h.freq.target : 1 }).map((_, i) => {
            const filled = h.freq.per === "day" ? i < c : c > 0;
            return (
              <span
                key={i}
                className="flex items-center justify-center rounded-full"
                style={{
                  width: 26, height: 26,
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
          <div className="truncate" style={{ color: P.text, fontSize: 15, textDecoration: done ? "line-through" : "none", textDecorationColor: P.faint }}>
            {h.name}
          </div>
          <div className="flex items-center gap-2 mt-0.5" style={{ fontSize: 11, color: P.dim }}>
            <span><CatDot color={catColor(h.category)} />{h.category}</span>
            <span style={{ color: PRIORITY[h.priority].color }}>·  {PRIORITY[h.priority].label}</span>
            {h.freq.per === "week" && <span style={{ color: wk >= h.freq.target ? P.ice : P.faint }}>{wk}/{h.freq.target} this wk</span>}
            {h.freq.per === "day" && h.freq.target > 1 && <span style={{ color: P.faint }}>{c}/{h.freq.target} today</span>}
          </div>
        </div>
        <button onClick={() => setSheet({ type: "note", habit: h, k: selKey })} aria-label="Add note" className="p-2 shrink-0">
          <StickyNote size={17} color={note ? P.ice : P.faint} fill={note ? P.ice : "none"} fillOpacity={note ? 0.25 : 0} />
        </button>
      </div>
    );
  };

  /* ---- views ---- */
  const TodayView = (
    <div className="px-4 pb-4">
      <div className="flex items-center justify-between pt-2 pb-3">
        <button onClick={() => setSelKey(keyOf(addDays(fromKey(selKey), -1)))} className="p-2 -ml-2" aria-label="Previous day">
          <ChevronLeft size={20} color={P.dim} />
        </button>
        <div className="text-center">
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 17, color: P.text }}>{isToday ? "Today" : fmt(selKey)}</div>
          <div style={{ fontSize: 11, color: P.faint }}>{isToday ? fmt(selKey) : "editing a past day"}</div>
        </div>
        <button
          onClick={() => setSelKey(keyOf(addDays(fromKey(selKey), 1)))}
          disabled={isToday}
          className="p-2 -mr-2"
          style={{ opacity: isToday ? 0.25 : 1 }}
          aria-label="Next day"
        >
          <ChevronRight size={20} color={P.dim} />
        </button>
      </div>

      {!isToday && (
        <button onClick={() => setSelKey(todayKey())} className="w-full mb-3 py-2 rounded-xl text-xs" style={{ background: "#2A2417", color: "#D9BC85", border: "1px solid #3D3421" }}>
          Backfilling {fmt(selKey)} — tap to return to today
        </button>
      )}

      <div className="h-1 rounded-full mb-5" style={{ background: P.raised }}>
        <div className="h-1 rounded-full" style={{ width: `${Math.round(todayRatio * 100)}%`, background: `linear-gradient(90deg, ${P.iceDeep}, ${P.iceBright})`, transition: "width 300ms" }} />
      </div>

      <div className="flex flex-col gap-2.5">
        {sortedActive.map((h) => <HabitRow key={h.id} h={h} />)}
        {active.length === 0 && (
          <div className="text-center py-14" style={{ color: P.faint, fontSize: 13 }}>
            {paused.length ? "Everything is paused. Resume habits from the Habits tab." : "No habits yet. Create your first one below."}
          </div>
        )}
      </div>

      {paused.length > 0 && (
        <div className="mt-6">
          <div className="uppercase tracking-widest mb-2" style={{ fontSize: 10, color: P.faint }}>Paused</div>
          <div className="flex flex-col gap-2">
            {paused.map((h) => (
              <div key={h.id} className="flex items-center gap-3 px-4 py-3 rounded-2xl" style={{ background: P.surface, opacity: 0.45 }}>
                <Pause size={15} color={P.faint} />
                <span className="flex-1 truncate" style={{ color: P.dim, fontSize: 14 }}>{h.name}</span>
                <button onClick={() => togglePause(h.id)} style={{ color: P.ice, fontSize: 12 }}>Resume</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const scopeLabel = scope.type === "all" ? "All habits" : scope.type === "cat" ? scope.value : (habits.find((h) => h.id === scope.value) || {}).name;

  const TIMEFRAMES = [
    { label: "4W", days: 28 },
    { label: "3M", days: 91 },
    { label: "6M", days: 182 },
    { label: "1Y", days: 364 },
  ];
  const tfLabel = (TIMEFRAMES.find((t) => t.days === tf) || {}).label;

  const scopeValue = scope.type === "all" ? "all" : `${scope.type}:${scope.value}`;
  const onScopeChange = (v) => {
    if (v === "all") setScope({ type: "all" });
    else {
      const idx = v.indexOf(":");
      setScope({ type: v.slice(0, idx), value: v.slice(idx + 1) });
    }
  };

  const FormView = (
    <div className="px-4 pb-4">
      <div className="flex items-center gap-2 pt-3 pb-4">
        <div className="relative flex-1">
          <select
            value={scopeValue}
            onChange={(e) => onScopeChange(e.target.value)}
            className="w-full appearance-none rounded-xl px-4 py-3 text-sm outline-none"
            style={{ background: P.surface, color: P.text, border: `1px solid ${P.border}` }}
            aria-label="Scope"
          >
            <option value="all">All habits</option>
            <optgroup label="Categories">
              {categories.map((c) => <option key={c} value={`cat:${c}`}>{c}</option>)}
            </optgroup>
            <optgroup label="Habits">
              {active.map((h) => <option key={h.id} value={`habit:${h.id}`}>{h.name}</option>)}
            </optgroup>
          </select>
          <span className="absolute right-4 top-1/2 pointer-events-none" style={{ transform: "translateY(-60%)", color: P.faint, fontSize: 11 }}>▾</span>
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
          <span>Best in {tfLabel} · <span style={{ color: P.text, fontFamily: FONT, fontWeight: 600 }}>{fs.best}d</span></span>
          <span>Scope · <span style={{ color: P.text }}>{scopeLabel}</span></span>
        </div>
      </div>

      <div className="rounded-2xl p-4 mt-3" style={{ background: P.surface, border: `1px solid ${P.border}` }}>
        <div className="uppercase tracking-widest mb-3" style={{ fontSize: 10, color: P.faint }}>Last {tfLabel === "4W" ? "4 weeks" : tfLabel === "3M" ? "3 months" : tfLabel === "6M" ? "6 months" : "12 months"}</div>
        <Heatmap habits={scoped} comps={comps} weeks={Math.ceil(tf / 7)} />
      </div>

      {scope.type !== "habit" && (
        <div className="mt-5 flex flex-col gap-2">
          {scoped.map((h) => {
            const s = habitStreak(h, comps);
            return (
              <button
                key={h.id}
                onClick={() => setScope({ type: "habit", value: h.id })}
                className="flex items-center gap-3 px-4 py-3 rounded-2xl text-left"
                style={{ background: P.surface, border: `1px solid ${P.border}` }}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate" style={{ color: P.text, fontSize: 14 }}>{h.name}</div>
                  <div style={{ fontSize: 11, color: P.dim }}><CatDot color={catColor(h.category)} />{h.category}</div>
                </div>
                <div className="flex gap-1">
                  {Array.from({ length: 14 }).map((_, i) => {
                    const k = keyOf(addDays(new Date(), i - 13));
                    return <span key={i} className="rounded-sm" style={{ width: 7, height: 18, background: HEAT[heatLevel(dayRatio([h], comps, k)) ?? 0] }} />;
                  })}
                </div>
                <div className="text-right shrink-0" style={{ width: 44 }}>
                  <div style={{ fontFamily: FONT, fontWeight: 600, color: s.n > 0 ? P.ice : P.faint, fontSize: 16 }}>{s.n}</div>
                  <div style={{ fontSize: 9, color: P.faint }}>{s.unit} streak</div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  const HabitsView = (
    <div className="px-4 pb-4">
      <div className="flex items-center justify-between pt-3 pb-4">
        <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 17, color: P.text }}>Habits</div>
        <button
          onClick={() => pauseAll(paused.length !== habits.length)}
          className="text-xs px-3 py-1.5 rounded-full"
          style={{ background: P.raised, color: P.dim, border: `1px solid ${P.border}` }}
        >
          {paused.length === habits.length && habits.length > 0 ? "Resume all" : "Pause all (trip)"}
        </button>
      </div>
      <div className="flex flex-col gap-2">
        {habits.map((h) => (
          <div key={h.id} className="flex items-center gap-2 px-4 py-3 rounded-2xl" style={{ background: P.surface, border: `1px solid ${P.border}`, opacity: h.paused ? 0.55 : 1 }}>
            <div className="min-w-0 flex-1">
              <div className="truncate" style={{ color: P.text, fontSize: 14 }}>{h.name}</div>
              <div style={{ fontSize: 11, color: P.dim }}>
                <CatDot color={catColor(h.category)} />{h.category} · {h.freq.target}× / {h.freq.per} · <span style={{ color: PRIORITY[h.priority].color }}>{PRIORITY[h.priority].label}</span>
                {h.paused && <span> · paused</span>}
              </div>
            </div>
            <button onClick={() => togglePause(h.id)} className="p-2" aria-label={h.paused ? "Resume" : "Pause"}>
              {h.paused ? <Play size={16} color={P.ice} /> : <Pause size={16} color={P.dim} />}
            </button>
            <button onClick={() => setSheet({ type: "edit", habit: h })} className="p-2" aria-label="Edit"><Pencil size={15} color={P.dim} /></button>
            <button onClick={() => removeHabit(h.id)} className="p-2" aria-label="Delete"><Trash2 size={15} color={P.faint} /></button>
          </div>
        ))}
      </div>
      <button
        onClick={() => setSheet({ type: "create" })}
        className="w-full mt-4 py-3.5 rounded-2xl flex items-center justify-center gap-2"
        style={{ background: P.ice, color: "#0B0D11", fontWeight: 600, fontSize: 14 }}
      >
        <Plus size={17} strokeWidth={2.5} /> New habit
      </button>
    </div>
  );

  /* ---- sheets ---- */
  const NoteSheet = ({ habit, k }) => {
    const [text, setText] = useState(getNote(comps, habit.id, k));
    return (
      <Sheet onClose={() => setSheet(null)} title={habit.name} subtitle={fmt(k)}>
        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="How did it go?"
          rows={4}
          className="w-full rounded-xl p-3 text-sm outline-none resize-none"
          style={{ background: P.raised, color: P.text, border: `1px solid ${P.border}` }}
        />
        <button
          onClick={() => { saveNote(habit.id, k, text.trim()); setSheet(null); }}
          className="w-full mt-3 py-3 rounded-xl"
          style={{ background: P.ice, color: "#0B0D11", fontWeight: 600, fontSize: 14 }}
        >
          Save note
        </button>
      </Sheet>
    );
  };

  const EditSheet = ({ habit }) => {
    const [name, setName] = useState(habit ? habit.name : "");
    const [cat, setCat] = useState(habit ? habit.category : categories[0]);
    const [newCat, setNewCat] = useState("");
    const [addingCat, setAddingCat] = useState(false);
    const [per, setPer] = useState(habit ? habit.freq.per : "day");
    const [target, setTarget] = useState(habit ? habit.freq.target : 1);
    const [prio, setPrio] = useState(habit ? habit.priority : "medium");
    const maxT = per === "day" ? 6 : 7;
    const finalCat = addingCat && newCat.trim() ? newCat.trim() : cat;
    const valid = name.trim().length > 0 && finalCat;

    const Seg = ({ options, value, onChange, colors }) => (
      <div className="flex rounded-xl p-1 gap-1" style={{ background: P.raised }}>
        {options.map((o) => (
          <button
            key={o.v}
            onClick={() => onChange(o.v)}
            className="flex-1 py-2 rounded-lg text-xs transition-colors"
            style={{
              background: value === o.v ? P.surface : "transparent",
              color: value === o.v ? (colors ? colors[o.v] : P.text) : P.faint,
              border: `1px solid ${value === o.v ? P.border : "transparent"}`,
              fontWeight: value === o.v ? 600 : 400,
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    );

    const Field = ({ label, children }) => (
      <div className="mb-4">
        <div className="uppercase tracking-widest mb-2" style={{ fontSize: 10, color: P.faint }}>{label}</div>
        {children}
      </div>
    );

    return (
      <Sheet onClose={() => setSheet(null)} title={habit ? "Edit habit" : "New habit"}>
        <Field label="Name">
          <input
            autoFocus={!habit}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Mobility work"
            className="w-full rounded-xl px-3 py-3 text-sm outline-none"
            style={{ background: P.raised, color: P.text, border: `1px solid ${P.border}` }}
          />
        </Field>
        <Field label="Category">
          <div className="flex gap-2 flex-wrap">
            {categories.map((c) => (
              <Chip key={c} active={!addingCat && cat === c} onClick={() => { setCat(c); setAddingCat(false); }} color={catColor(c)}>{c}</Chip>
            ))}
            <Chip active={addingCat} onClick={() => setAddingCat(true)}>+ New</Chip>
          </div>
          {addingCat && (
            <input
              autoFocus
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              placeholder="Category name"
              className="w-full mt-2 rounded-xl px-3 py-2.5 text-sm outline-none"
              style={{ background: P.raised, color: P.text, border: `1px solid ${P.border}` }}
            />
          )}
        </Field>
        <Field label="Frequency">
          <Seg options={[{ v: "day", label: "Daily" }, { v: "week", label: "Weekly" }]} value={per} onChange={(v) => { setPer(v); setTarget(1); }} />
          <div className="flex items-center justify-between mt-2 rounded-xl px-4 py-2.5" style={{ background: P.raised, border: `1px solid ${P.border}` }}>
            <span style={{ fontSize: 13, color: P.dim }}>{target}× per {per}</span>
            <div className="flex gap-2">
              <button onClick={() => setTarget(Math.max(1, target - 1))} className="w-8 h-8 rounded-lg" style={{ background: P.surface, color: P.text, border: `1px solid ${P.border}` }}>−</button>
              <button onClick={() => setTarget(Math.min(maxT, target + 1))} className="w-8 h-8 rounded-lg" style={{ background: P.surface, color: P.text, border: `1px solid ${P.border}` }}>+</button>
            </div>
          </div>
        </Field>
        <Field label="Priority">
          <Seg
            options={[{ v: "high", label: "High" }, { v: "medium", label: "Medium" }, { v: "low", label: "Low" }]}
            value={prio}
            onChange={setPrio}
            colors={{ high: PRIORITY.high.color, medium: PRIORITY.medium.color, low: P.text }}
          />
        </Field>
        <button
          disabled={!valid}
          onClick={() => saveHabit({ name: name.trim(), category: finalCat, priority: prio, freq: { per, target } }, habit ? habit.id : null)}
          className="w-full py-3.5 rounded-xl"
          style={{ background: valid ? P.ice : P.raised, color: valid ? "#0B0D11" : P.faint, fontWeight: 600, fontSize: 14 }}
        >
          {habit ? "Save changes" : "Create habit"}
        </button>
      </Sheet>
    );
  };

  const Sheet = ({ title, subtitle, children, onClose }) => (
    <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ background: "rgba(0,0,0,0.6)" }} onClick={onClose}>
      <div
        className="w-full max-w-md rounded-t-3xl p-5 pb-8 overflow-y-auto"
        style={{ background: P.surface, maxHeight: "88vh", borderTop: `1px solid ${P.border}` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <div>
            <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 17, color: P.text }}>{title}</div>
            {subtitle && <div style={{ fontSize: 12, color: P.faint }}>{subtitle}</div>}
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full" style={{ background: P.raised }} aria-label="Close"><X size={16} color={P.dim} /></button>
        </div>
        {children}
      </div>
    </div>
  );

  const tabs = [
    { id: "today", label: "Today", icon: CheckCircle2 },
    { id: "form", label: "Form", icon: Activity },
    { id: "habits", label: "Habits", icon: ListTodo },
  ];

  return (
    <div className="min-h-screen flex justify-center" style={{ background: P.bg, fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap');
        *::-webkit-scrollbar{display:none} *{scrollbar-width:none}
        @media (prefers-reduced-motion: reduce){*{transition:none!important}}`}</style>
      <div className="w-full max-w-md flex flex-col" style={{ minHeight: "100vh" }}>
        <div className="flex-1 overflow-y-auto pb-24">
          {view === "today" && TodayView}
          {view === "form" && FormView}
          {view === "habits" && HabitsView}
        </div>
        <div className="fixed bottom-0 left-0 right-0 flex justify-center" style={{ background: "linear-gradient(transparent, rgba(11,13,17,0.9) 30%)" }}>
          <div className="w-full max-w-md flex px-6 pb-6 pt-3" style={{ borderTop: `1px solid ${P.border}`, background: "rgba(11,13,17,0.92)", backdropFilter: "blur(12px)" }}>
            {tabs.map((t) => {
              const Icon = t.icon;
              const on = view === t.id;
              return (
                <button key={t.id} onClick={() => setView(t.id)} className="flex-1 flex flex-col items-center gap-1 py-1">
                  <Icon size={20} color={on ? P.ice : P.faint} strokeWidth={on ? 2.2 : 1.8} />
                  <span style={{ fontSize: 10, color: on ? P.ice : P.faint, fontWeight: on ? 600 : 400 }}>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {sheet && sheet.type === "note" && <NoteSheet habit={sheet.habit} k={sheet.k} />}
      {sheet && (sheet.type === "create" || sheet.type === "edit") && <EditSheet habit={sheet.type === "edit" ? sheet.habit : null} />}
    </div>
  );
}