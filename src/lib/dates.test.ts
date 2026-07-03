import { describe, expect, it } from "vitest";
import { addDays, addDaysKey, fromKey, keyOf, startOfWeekKey } from "./dates";

// vitest is configured with TZ=America/New_York; guard DST assertions in
// case the platform ignores the env var
const tzApplied = Intl.DateTimeFormat().resolvedOptions().timeZone === "America/New_York";

describe("keyOf / fromKey", () => {
  it("round-trips a local calendar date", () => {
    expect(keyOf(fromKey("2025-06-18"))).toBe("2025-06-18");
    expect(keyOf(fromKey("2024-02-29"))).toBe("2024-02-29");
  });

  it("uses local date components, with zero padding", () => {
    expect(keyOf(new Date(2025, 0, 5))).toBe("2025-01-05");
    expect(keyOf(new Date(2025, 11, 31, 23, 59, 59))).toBe("2025-12-31");
  });
});

describe("addDays", () => {
  it("crosses month and year boundaries", () => {
    expect(addDaysKey("2025-01-31", 1)).toBe("2025-02-01");
    expect(addDaysKey("2025-12-31", 1)).toBe("2026-01-01");
    expect(addDaysKey("2025-03-01", -1)).toBe("2025-02-28");
    expect(addDaysKey("2024-03-01", -1)).toBe("2024-02-29"); // leap year
  });

  it("is symmetric", () => {
    expect(addDaysKey(addDaysKey("2025-06-18", -100), 100)).toBe("2025-06-18");
  });

  it("does not mutate its input", () => {
    const d = fromKey("2025-06-18");
    addDays(d, 5);
    expect(keyOf(d)).toBe("2025-06-18");
  });
});

describe("startOfWeek (Monday start)", () => {
  it("maps every weekday to the preceding Monday", () => {
    expect(startOfWeekKey("2025-06-16")).toBe("2025-06-16"); // Mon → itself
    expect(startOfWeekKey("2025-06-18")).toBe("2025-06-16"); // Wed
    expect(startOfWeekKey("2025-06-22")).toBe("2025-06-16"); // Sun → previous Mon
    expect(startOfWeekKey("2025-06-23")).toBe("2025-06-23"); // next Mon
  });

  it("crosses month boundaries", () => {
    expect(startOfWeekKey("2025-06-01")).toBe("2025-05-26"); // Sun Jun 1 → Mon May 26
  });
});

describe.runIf(tzApplied)("DST transitions (America/New_York)", () => {
  it("spring forward 2025-03-09: day arithmetic stays on calendar days", () => {
    expect(addDaysKey("2025-03-08", 1)).toBe("2025-03-09");
    expect(addDaysKey("2025-03-09", 1)).toBe("2025-03-10");
    expect(addDaysKey("2025-03-08", 2)).toBe("2025-03-10");
    expect(addDaysKey("2025-03-10", -2)).toBe("2025-03-08");
  });

  it("fall back 2025-11-02: no duplicated or skipped day keys", () => {
    expect(addDaysKey("2025-11-01", 1)).toBe("2025-11-02");
    expect(addDaysKey("2025-11-02", 1)).toBe("2025-11-03");
    expect(addDaysKey("2025-11-03", -2)).toBe("2025-11-01");
  });

  it("startOfWeek across the spring-forward Sunday", () => {
    expect(startOfWeekKey("2025-03-09")).toBe("2025-03-03"); // DST Sunday → its Monday
    expect(startOfWeekKey("2025-03-10")).toBe("2025-03-10");
  });

  it("keyOf near midnight around transitions", () => {
    expect(keyOf(new Date(2025, 2, 9, 0, 30))).toBe("2025-03-09");
    expect(keyOf(new Date(2025, 2, 9, 3, 0))).toBe("2025-03-09");
    expect(keyOf(new Date(2025, 10, 2, 1, 30))).toBe("2025-11-02");
  });
});
