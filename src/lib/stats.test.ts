import { describe, expect, it } from "vitest";
import { dayInfo, dayRatio, formStats, habitStreak, heatLevel, isPausedOn } from "./stats";
import type { CompMap, Habit, PausePeriod } from "./types";

/* today is fixed for determinism: Wed 2025-06-18; week starts Mon 06-16 */
const TODAY = "2025-06-18";

const habit = (id: string, per: "day" | "week", target: number, createdKey = "2025-05-01"): Habit => ({
  id,
  name: id,
  category: "Test",
  priority: "medium",
  freq: { per, target },
  createdKey,
  sortOrder: 0,
});

const comps = (entries: Record<string, Record<string, number>>): CompMap => {
  const out: CompMap = {};
  for (const [hid, days] of Object.entries(entries)) {
    out[hid] = {};
    for (const [k, n] of Object.entries(days)) out[hid][k] = { n };
  }
  return out;
};

const pause = (habitId: string | null, startKey: string, endKey: string | null = null): PausePeriod => ({
  id: `p-${habitId ?? "global"}-${startKey}`,
  habitId,
  startKey,
  endKey,
});

describe("dayRatio", () => {
  it("mixes daily targets and weekly targets ÷ 7", () => {
    const hs = [habit("a", "day", 2), habit("b", "week", 3)];
    const c = comps({ a: { [TODAY]: 1 }, b: { [TODAY]: 1 } });
    // due = 2 + 3/7; done = min(1,2) + 1
    expect(dayRatio(hs, c, TODAY, [])).toBeCloseTo(2 / (2 + 3 / 7), 10);
  });

  it("caps daily done at target but counts weekly raw", () => {
    const hs = [habit("a", "day", 1)];
    const c = comps({ a: { [TODAY]: 5 } });
    expect(dayRatio(hs, c, TODAY, [])).toBe(1);

    const hw = [habit("b", "week", 3)];
    const cw = comps({ b: { [TODAY]: 5 } });
    expect(dayRatio(hw, cw, TODAY, [])).toBe(1); // 5 / (3/7) capped at 1
  });

  it("is null when nothing is due", () => {
    expect(dayRatio([], {}, TODAY, [])).toBeNull();
    // before creation
    const hs = [habit("a", "day", 1, "2025-06-20")];
    expect(dayRatio(hs, {}, TODAY, [])).toBeNull();
  });

  it("excludes habits created after the day", () => {
    const hs = [habit("a", "day", 1, "2025-06-01"), habit("late", "day", 1, "2025-06-17")];
    const c = comps({ a: { "2025-06-10": 1 } });
    expect(dayRatio(hs, c, "2025-06-10", [])).toBe(1); // "late" not yet due
  });

  it("is 0 for a due day with no completions", () => {
    const hs = [habit("a", "day", 1)];
    expect(dayRatio(hs, {}, TODAY, [])).toBe(0);
  });
});

describe("dayInfo pause semantics", () => {
  const hs = [habit("a", "day", 1), habit("b", "day", 1)];

  it("reports paused=true when every existing habit is paused (global)", () => {
    const ps = [pause(null, "2025-06-10")]; // open-ended trip mode
    expect(dayInfo(hs, {}, "2025-06-12", ps)).toEqual({ ratio: null, paused: true });
    // before the pause started, normal ratio
    expect(dayInfo(hs, {}, "2025-06-09", ps)).toEqual({ ratio: 0, paused: false });
  });

  it("excludes an individually paused habit from due", () => {
    const ps = [pause("a", "2025-06-10", "2025-06-14")];
    const c = comps({ b: { "2025-06-12": 1 } });
    expect(dayInfo(hs, c, "2025-06-12", ps)).toEqual({ ratio: 1, paused: false });
    // pause window is inclusive; day after end is active again
    expect(dayInfo(hs, c, "2025-06-15", ps).ratio).toBe(0);
  });

  it("closed pause periods cover start..end inclusive", () => {
    const ps = [pause("a", "2025-06-10", "2025-06-12")];
    expect(isPausedOn("a", "2025-06-09", ps)).toBe(false);
    expect(isPausedOn("a", "2025-06-10", ps)).toBe(true);
    expect(isPausedOn("a", "2025-06-12", ps)).toBe(true);
    expect(isPausedOn("a", "2025-06-13", ps)).toBe(false);
  });

  it("global pauses apply to every habit; per-habit only to theirs", () => {
    const ps = [pause(null, "2025-06-10", "2025-06-11"), pause("a", "2025-06-14", null)];
    expect(isPausedOn("b", "2025-06-10", ps)).toBe(true);
    expect(isPausedOn("b", "2025-06-14", ps)).toBe(false);
    expect(isPausedOn("a", "2025-06-20", ps)).toBe(true); // open-ended
  });
});

describe("formStats", () => {
  const h = [habit("d", "day", 1, "2025-06-01")];

  it("counts today when in form", () => {
    const c = comps({ d: { "2025-06-14": 1, "2025-06-15": 1, "2025-06-16": 1, "2025-06-17": 1, [TODAY]: 1 } });
    const fs = formStats(h, c, [], 7, TODAY);
    expect(fs.streak).toBe(5);
    expect(fs.best).toBe(5);
    // window 2025-06-12..18: five 1s, two 0s
    expect(fs.rate).toBeCloseTo(5 / 7, 10);
  });

  it("does not break the streak when today is not yet in form", () => {
    const c = comps({ d: { "2025-06-14": 1, "2025-06-15": 1, "2025-06-16": 1, "2025-06-17": 1 } });
    expect(formStats(h, c, [], 7, TODAY).streak).toBe(4);
  });

  it("breaks on a non-paused day below the in-form threshold", () => {
    const c = comps({ d: { "2025-06-16": 1, [TODAY]: 1 } }); // gap on 06-17
    expect(formStats(h, c, [], 7, TODAY).streak).toBe(1);
  });

  it("skips paused days: streak survives, rate ignores them", () => {
    const c = comps({
      d: { "2025-06-10": 1, "2025-06-11": 1, "2025-06-12": 1, "2025-06-16": 1, "2025-06-17": 1, [TODAY]: 1 },
    });
    const ps = [pause("d", "2025-06-13", "2025-06-15")];
    const fs = formStats(h, c, ps, 9, TODAY); // window 06-10..18
    expect(fs.streak).toBe(6);
    expect(fs.best).toBe(6);
    expect(fs.rate).toBe(1); // 6 in-form days, 3 paused days excluded
  });

  it("global pause behaves like a per-habit pause for the whole scope", () => {
    const c = comps({
      d: { "2025-06-10": 1, "2025-06-11": 1, "2025-06-12": 1, "2025-06-16": 1, "2025-06-17": 1, [TODAY]: 1 },
    });
    const ps = [pause(null, "2025-06-13", "2025-06-15")];
    expect(formStats(h, c, ps, 9, TODAY).streak).toBe(6);
  });

  it("uses the 80% in-form threshold", () => {
    const hs = [habit("x", "day", 5, "2025-06-01")];
    const c = comps({ x: { [TODAY]: 4 } }); // exactly 0.8
    expect(formStats(hs, c, [], 7, TODAY).streak).toBe(1);
    const c2 = comps({ x: { [TODAY]: 3 } }); // 0.6
    expect(formStats(hs, c2, [], 7, TODAY).streak).toBe(0);
  });
});

describe("habitStreak (daily)", () => {
  const h = habit("d", "day", 2, "2025-06-01");

  it("counts consecutive days meeting the target; today counts if met", () => {
    const c = comps({ d: { "2025-06-16": 2, "2025-06-17": 2, [TODAY]: 2 } });
    expect(habitStreak(h, c, [], TODAY)).toEqual({ n: 3, unit: "day" });
  });

  it("today unmet doesn't break; below-target day does", () => {
    const c = comps({ d: { "2025-06-16": 2, "2025-06-17": 1 } });
    expect(habitStreak(h, c, [], TODAY).n).toBe(0); // 06-17 below target
    const c2 = comps({ d: { "2025-06-16": 2, "2025-06-17": 2 } });
    expect(habitStreak(h, c2, [], TODAY).n).toBe(2);
  });

  it("stops at the habit's creation date", () => {
    const young = habit("y", "day", 1, "2025-06-16");
    const c = comps({ y: { "2025-06-15": 1, "2025-06-16": 1, "2025-06-17": 1, [TODAY]: 1 } });
    expect(habitStreak(young, c, [], TODAY).n).toBe(3); // 06-15 before creation
  });

  it("skips paused days", () => {
    const c = comps({ d: { "2025-06-10": 2, "2025-06-11": 2, "2025-06-16": 2, "2025-06-17": 2, [TODAY]: 2 } });
    const ps = [pause("d", "2025-06-12", "2025-06-15")];
    expect(habitStreak(h, c, ps, TODAY).n).toBe(5);
  });
});

describe("habitStreak (weekly, Monday-start)", () => {
  const w = habit("w", "week", 2, "2025-05-01");

  it("counts consecutive weeks meeting the target", () => {
    const c = comps({
      w: { "2025-06-16": 1, "2025-06-17": 1, "2025-06-09": 1, "2025-06-11": 1, "2025-06-02": 1 },
    });
    // current wk 2, prev wk 2, wk of 06-02 only 1 → breaks
    expect(habitStreak(w, c, [], TODAY)).toEqual({ n: 2, unit: "week" });
  });

  it("current week unmet doesn't break the streak", () => {
    const c = comps({ w: { "2025-06-09": 1, "2025-06-11": 1, "2025-06-02": 1, "2025-06-04": 1 } });
    expect(habitStreak(w, c, [], TODAY).n).toBe(2);
  });

  it("a Sunday completion belongs to the Monday-start week", () => {
    const c = comps({ w: { "2025-06-09": 1, "2025-06-15": 1 } }); // Mon + Sun same week
    expect(habitStreak(w, c, [], TODAY).n).toBe(1);
  });

  it("skips weeks fully inside a pause period", () => {
    const c = comps({ w: { "2025-06-16": 1, "2025-06-17": 1, "2025-06-02": 1, "2025-06-04": 1 } });
    const ps = [pause("w", "2025-06-09", "2025-06-15")]; // exactly the middle week
    expect(habitStreak(w, c, ps, TODAY).n).toBe(2);
  });
});

describe("heatLevel", () => {
  it("maps ratios into the 6-step scale", () => {
    expect(heatLevel(null)).toBeNull();
    expect(heatLevel(0)).toBe(0);
    expect(heatLevel(0.05)).toBe(1); // never rounds a non-zero day to 0
    expect(heatLevel(0.5)).toBe(3);
    expect(heatLevel(0.79)).toBe(4);
    expect(heatLevel(1)).toBe(5);
  });
});
