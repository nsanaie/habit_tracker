import { CAT_COLORS } from "../theme";
import type { Habit } from "./types";

/** category list derived client-side from habits, in first-use order */
export function deriveCategories(habits: Habit[]): string[] {
  const seen: string[] = [];
  for (const h of habits) if (!seen.includes(h.category)) seen.push(h.category);
  return seen;
}

export function catColor(categories: string[], name: string): string {
  const idx = Math.max(0, categories.indexOf(name));
  return CAT_COLORS[idx % CAT_COLORS.length] as string;
}
