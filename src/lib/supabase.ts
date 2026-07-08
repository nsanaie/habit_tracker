import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** false → the app runs in local demo mode with seed data */
export const hasSupabase = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = hasSupabase
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // password auth only — no URL-based (magic link / OAuth) callback
        detectSessionInUrl: false,
      },
    })
  : null;

/* ---- row shapes (hand-written; single-user app, no codegen) ---- */

export interface HabitRow {
  id: string;
  name: string;
  category: string;
  priority: "high" | "medium" | "low";
  freq_per: "day" | "week";
  freq_target: number;
  created_local_date: string;
  archived_at: string | null;
  sort_order: number | null;
}

export interface CompletionRow {
  habit_id: string;
  local_date: string;
  count: number;
  note: string | null;
}

export interface PausePeriodRow {
  id: string;
  habit_id: string | null;
  start_local_date: string;
  end_local_date: string | null;
}
