export type Priority = "high" | "medium" | "low";
export type FreqPer = "day" | "week";

export interface Freq {
  per: FreqPer;
  target: number;
}

export interface Habit {
  id: string;
  name: string;
  category: string;
  priority: Priority;
  freq: Freq;
  /** local calendar date at creation, e.g. "2026-07-03" */
  createdKey: string;
  sortOrder: number | null;
}

export interface CompEntry {
  n: number;
  note?: string;
}

/** habitId → localDate key → entry */
export type CompMap = Record<string, Record<string, CompEntry>>;

export interface PausePeriod {
  id: string;
  /** null = global pause (trip mode) */
  habitId: string | null;
  startKey: string;
  /** null = still paused */
  endKey: string | null;
}

export interface HabitDraft {
  name: string;
  category: string;
  priority: Priority;
  freq: Freq;
}
