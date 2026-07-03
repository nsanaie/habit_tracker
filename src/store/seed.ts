/**
 * Deterministic demo data, ported from the prototype. Used only when the
 * app runs without Supabase env vars (local demo mode).
 */
import { addDaysKey, todayKey } from "../lib/dates";
import type { CompMap, Habit } from "../lib/types";

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DAYS_BACK = 130;

interface SeedHabit extends Habit {
  adhere: number;
}

export function seedData(): { habits: Habit[]; comps: CompMap } {
  const createdKey = addDaysKey(todayKey(), -DAYS_BACK);
  const seeds: SeedHabit[] = [
    { id: "h1", name: "Lift", category: "Fitness", priority: "high", freq: { per: "week", target: 5 }, createdKey, sortOrder: 0, adhere: 0.78 },
    { id: "h2", name: "Zone 2 cardio", category: "Fitness", priority: "medium", freq: { per: "week", target: 3 }, createdKey, sortOrder: 1, adhere: 0.45 },
    { id: "h3", name: "Skincare AM + PM", category: "Skincare", priority: "medium", freq: { per: "day", target: 2 }, createdKey, sortOrder: 2, adhere: 0.82 },
    { id: "h4", name: "Creatine", category: "Diet", priority: "high", freq: { per: "day", target: 1 }, createdKey, sortOrder: 3, adhere: 0.9 },
    { id: "h5", name: "Hit protein target", category: "Diet", priority: "high", freq: { per: "day", target: 1 }, createdKey, sortOrder: 4, adhere: 0.75 },
    { id: "h6", name: "Read 10 pages", category: "Mind", priority: "low", freq: { per: "day", target: 1 }, createdKey, sortOrder: 5, adhere: 0.55 },
  ];

  const rnd = mulberry32(42);
  const comps: CompMap = {};
  const today = todayKey();
  for (const h of seeds) {
    const byDay: CompMap[string] = {};
    for (let i = DAYS_BACK; i >= 1; i--) {
      const k = addDaysKey(today, -i);
      if (h.freq.per === "day") {
        let n = 0;
        for (let c = 0; c < h.freq.target; c++) if (rnd() < h.adhere) n++;
        if (n > 0) byDay[k] = { n };
      } else {
        // weekly: probability tuned so ~adhere of weeks hit target
        const p = (h.freq.target / 7) * (0.6 + h.adhere * 0.55);
        if (rnd() < p) byDay[k] = { n: 1 };
      }
    }
    comps[h.id] = byDay;
  }
  const y = addDaysKey(today, -1);
  const h1y = comps["h1"]?.[y];
  if (h1y) h1y.note = "Push day — hit a bench PR, shoulder felt fine.";

  const habits: Habit[] = seeds.map(({ adhere: _a, ...h }) => h);
  return { habits, comps };
}
