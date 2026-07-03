/**
 * Pure stats logic, ported from the prototype with one upgrade: pause
 * periods. Days inside a pause period (per-habit or global) are skipped
 * entirely — they don't break streaks, don't count toward consistency %,
 * and render as a distinct neutral cell in the heatmap.
 *
 * All functions take `today` as an explicit day key so they are pure and
 * testable; callers pass todayKey() from dates.ts.
 */
import { addDays, addDaysKey, fromKey, keyOf, startOfWeek } from "./dates";
import type { CompMap, Habit, PausePeriod } from "./types";

export const IN_FORM = 0.8;

/* how far back streak walks go before giving up (protects against
   pathological data; prototype used 400) */
const MAX_WALK_DAYS = 800;
const MAX_WALK_WEEKS = 120;

export const getC = (comps: CompMap, hid: string, k: string): number =>
  comps[hid]?.[k]?.n ?? 0;

export const getNote = (comps: CompMap, hid: string, k: string): string =>
  comps[hid]?.[k]?.note ?? "";

/** is this habit paused on day k (by a per-habit or global period)? */
export const isPausedOn = (hid: string, k: string, pauses: PausePeriod[]): boolean =>
  pauses.some(
    (p) =>
      (p.habitId === null || p.habitId === hid) &&
      p.startKey <= k &&
      (p.endKey === null || k <= p.endKey)
  );

export interface DayInfo {
  /** fraction of due targets completed, capped at 1; null when nothing was due */
  ratio: number | null;
  /** true when habits existed on this day but every one of them was paused */
  paused: boolean;
}

/**
 * dayRatio with pause awareness. Paused habits are not due; a day where
 * all existing habits are paused reports { ratio: null, paused: true }.
 */
export function dayInfo(habits: Habit[], comps: CompMap, k: string, pauses: PausePeriod[]): DayInfo {
  let due = 0;
  let done = 0;
  let anyCreated = false;
  let anyActive = false;
  for (const h of habits) {
    if (k < h.createdKey) continue;
    anyCreated = true;
    if (isPausedOn(h.id, k, pauses)) continue;
    anyActive = true;
    const t = h.freq.target;
    if (h.freq.per === "day") {
      due += t;
      done += Math.min(getC(comps, h.id, k), t);
    } else {
      due += t / 7;
      done += getC(comps, h.id, k);
    }
  }
  if (!anyActive) return { ratio: null, paused: anyCreated };
  return { ratio: Math.min(1, done / due), paused: false };
}

export const dayRatio = (habits: Habit[], comps: CompMap, k: string, pauses: PausePeriod[]): number | null =>
  dayInfo(habits, comps, k, pauses).ratio;

export interface FormStats {
  /** consecutive in-form days ending today (paused days skipped) */
  streak: number;
  /** best in-form run inside the window */
  best: number;
  /** mean day ratio over non-paused, due days in the window */
  rate: number;
}

/**
 * Form streak = consecutive days with ratio >= IN_FORM ending today.
 * Today counts if already in form but doesn't break the streak otherwise.
 * Paused days are skipped: they neither extend nor break the streak.
 * Best streak + consistency rate are computed within the selected window.
 */
export function formStats(
  habits: Habit[],
  comps: CompMap,
  pauses: PausePeriod[],
  windowDays: number,
  today: string
): FormStats {
  let streak = 0;
  {
    const info = dayInfo(habits, comps, today, pauses);
    if (info.ratio !== null && info.ratio >= IN_FORM) streak = 1;
  }
  let d = addDays(fromKey(today), -1);
  for (let i = 0; i < MAX_WALK_DAYS; i++) {
    const k = keyOf(d);
    const info = dayInfo(habits, comps, k, pauses);
    if (info.paused) {
      d = addDays(d, -1);
      continue;
    }
    if (info.ratio !== null && info.ratio >= IN_FORM) {
      streak++;
      d = addDays(d, -1);
    } else break;
  }

  let best = 0;
  let run = 0;
  let sum = 0;
  let cnt = 0;
  for (let i = windowDays - 1; i >= 0; i--) {
    const k = addDaysKey(today, -i);
    const info = dayInfo(habits, comps, k, pauses);
    if (info.paused) continue; // skipped entirely: run survives a pause
    if (info.ratio !== null && info.ratio >= IN_FORM) {
      run++;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
    if (info.ratio !== null) {
      sum += info.ratio;
      cnt++;
    }
  }
  return { streak, best: Math.max(best, run), rate: cnt ? sum / cnt : 0 };
}

export interface HabitStreak {
  n: number;
  unit: "day" | "week";
}

/**
 * Per-habit streaks. Daily: consecutive days meeting target. Weekly:
 * consecutive Monday-weeks meeting target. The current period counts if
 * already met but doesn't break the streak if not.
 * Paused days are skipped for daily habits; weeks fully inside a pause
 * are skipped for weekly habits (a partially paused week still counts
 * against the normal target).
 */
export function habitStreak(h: Habit, comps: CompMap, pauses: PausePeriod[], today: string): HabitStreak {
  const t = h.freq.target;
  if (h.freq.per === "day") {
    let s = 0;
    if (!isPausedOn(h.id, today, pauses) && getC(comps, h.id, today) >= t) s = 1;
    let d = addDays(fromKey(today), -1);
    for (let i = 0; i < MAX_WALK_DAYS; i++) {
      const k = keyOf(d);
      if (k < h.createdKey) break;
      if (isPausedOn(h.id, k, pauses)) {
        d = addDays(d, -1);
        continue;
      }
      if (getC(comps, h.id, k) >= t) {
        s++;
        d = addDays(d, -1);
      } else break;
    }
    return { n: s, unit: "day" };
  }

  const wkCount = (start: Date): number => {
    let c = 0;
    for (let i = 0; i < 7; i++) c += getC(comps, h.id, keyOf(addDays(start, i)));
    return c;
  };
  const wkPaused = (start: Date): boolean => {
    for (let i = 0; i < 7; i++) if (!isPausedOn(h.id, keyOf(addDays(start, i)), pauses)) return false;
    return true;
  };

  let s = 0;
  const ws = startOfWeek(fromKey(today));
  if (!wkPaused(ws) && wkCount(ws) >= t) s = 1;
  let prev = addDays(ws, -7);
  for (let i = 0; i < MAX_WALK_WEEKS; i++) {
    if (keyOf(addDays(prev, 6)) < h.createdKey) break;
    if (wkPaused(prev)) {
      prev = addDays(prev, -7);
      continue;
    }
    if (wkCount(prev) >= t) {
      s++;
      prev = addDays(prev, -7);
    } else break;
  }
  return { n: s, unit: "week" };
}

/** 0 for ratio 0, else 1..5 into the 6-step HEAT scale; null passes through */
export function heatLevel(r: number | null): number | null {
  if (r === null) return null;
  if (r <= 0) return 0;
  return Math.max(1, Math.round(r * 5));
}
