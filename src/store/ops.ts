/**
 * Outbox operations — the unit of the write queue between the optimistic
 * local store and Supabase. Conflict policy is last-write-wins per
 * (habit_id, local_date) via upsert on the unique constraint.
 */
import type { Habit, PausePeriod } from "../lib/types";

export type Op =
  | { kind: "habit-upsert"; habit: Habit }
  | { kind: "habit-archive"; id: string; at: string }
  | {
      kind: "comp-upsert";
      habitId: string;
      k: string;
      n: number;
      note: string | null;
      tz: string;
      updatedAt: string;
    }
  | { kind: "pause-upsert"; pause: PausePeriod }
  | { kind: "pause-delete"; id: string };

/**
 * Rapid taps on an N×/day habit produce several comp-upserts for the same
 * cell; only the latest matters. Same for repeated edits of a habit/pause.
 */
export function coalesceKey(op: Op): string | null {
  switch (op.kind) {
    case "comp-upsert":
      return `comp:${op.habitId}:${op.k}`;
    case "habit-upsert":
      return `habit:${op.habit.id}`;
    case "pause-upsert":
      return `pause:${op.pause.id}`;
    default:
      return null;
  }
}
