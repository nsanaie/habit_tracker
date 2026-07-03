/**
 * Sync layer — local demo implementation.
 * This file is replaced by the Supabase-backed implementation in the data
 * layer step; the store only talks to this interface.
 */
import type { CompMap, Habit, PausePeriod } from "../lib/types";
import type { Op } from "./ops";
import { seedData } from "./seed";

export type AuthStatus = "loading" | "signedout" | "sent" | "ready";

export interface Snapshot {
  habits: Habit[];
  comps: CompMap;
  pauses: PausePeriod[];
}

export interface SyncHandlers {
  hydrate(data: Snapshot): void;
  setStatus(s: AuthStatus): void;
  setUserEmail(e: string | null): void;
  setOnline(b: boolean): void;
  setPending(n: number): void;
}

/** true when a real backend is configured */
export const hasBackend = false;

export function initSync(h: SyncHandlers): void {
  const { habits, comps } = seedData();
  h.hydrate({ habits, comps, pauses: [] });
  h.setStatus("ready");
}

export function enqueue(_op: Op): void {
  /* demo mode: nothing to sync */
}

export function persistSnapshot(_snap: Snapshot): void {
  /* demo mode: in-memory only */
}

export async function signInWithEmail(_email: string): Promise<{ error?: string }> {
  return { error: "Supabase is not configured — set VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY." };
}

export async function signOutUser(): Promise<void> {
  /* demo mode */
}

/** called when the app regains focus/connectivity: flush queue + refresh */
export function kickSync(): void {
  /* demo mode */
}
