/**
 * Sync layer: Supabase-backed with optimistic writes.
 *
 * The store applies every mutation to local state instantly and hands an
 * Op here. Ops go into an ordered outbox (coalesced per target) and are
 * flushed serially when online + signed in. Conflict policy is
 * last-write-wins per (habit_id, local_date) via upsert on the unique
 * constraint. Without Supabase env vars the app runs in demo mode.
 */
import type { Session } from "@supabase/supabase-js";
import {
  hasSupabase,
  supabase,
  type CompletionRow,
  type HabitRow,
  type PausePeriodRow,
} from "../lib/supabase";
import type { CompMap, Habit, PausePeriod } from "../lib/types";
import { idbClear, idbGet, idbSet } from "./idb";
import { coalesceKey, type Op } from "./ops";
import { seedData } from "./seed";

export type AuthStatus = "loading" | "signedout" | "ready";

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

export const hasBackend = hasSupabase;

let handlers: SyncHandlers | null = null;
let session: Session | null = null;
let queue: Op[] = [];
let flushing = false;

const setPending = () => handlers?.setPending(queue.length);
const persistQueue = () => {
  if (hasSupabase) void idbSet("outbox", queue);
};

/* ---------------- init ---------------- */

export function initSync(h: SyncHandlers): void {
  handlers = h;
  if (!supabase) {
    const { habits, comps } = seedData();
    h.hydrate({ habits, comps, pauses: [] });
    h.setStatus("ready");
    return;
  }
  void (async () => {
    // cold launch (possibly offline): show cached data + restore the queue
    // before any network round-trip
    const [snap, box] = await Promise.all([
      idbGet<Snapshot>("snapshot"),
      idbGet<Op[]>("outbox"),
    ]);
    if (box && box.length > 0) {
      queue = box;
      setPending();
    }
    if (snap) {
      snapHydrated = true;
      h.hydrate(snap);
      h.setStatus("ready");
    }

    const { data } = await supabase.auth.getSession();
    applySession(data.session);

    supabase.auth.onAuthStateChange((event, s) => {
      // ignore token refreshes; only react to sign-in/out transitions
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "INITIAL_SESSION") {
        applySession(s);
      } else {
        session = s;
      }
    });
  })();
}

let hadSession = false;
let snapHydrated = false;
function applySession(s: Session | null): void {
  session = s;
  // offline with cached data: don't bounce to the login screen just
  // because the session couldn't be confirmed right now
  if (!s && snapHydrated && typeof navigator !== "undefined" && !navigator.onLine) return;
  if (s) {
    handlers?.setUserEmail(s.user.email ?? null);
    handlers?.setStatus("ready");
    if (!hadSession) {
      hadSession = true;
      void flush().then(() => pullAll());
    }
  } else {
    hadSession = false;
    handlers?.setUserEmail(null);
    handlers?.setStatus("signedout");
  }
}

/* ---------------- pull ---------------- */

const rowToHabit = (r: HabitRow): Habit => ({
  id: r.id,
  name: r.name,
  category: r.category,
  priority: r.priority,
  freq: { per: r.freq_per, target: r.freq_target },
  createdKey: r.created_local_date,
  sortOrder: r.sort_order,
});

const rowToPause = (r: PausePeriodRow): PausePeriod => ({
  id: r.id,
  habitId: r.habit_id,
  startKey: r.start_local_date,
  endKey: r.end_local_date,
});

/**
 * Fetch everything, then replay still-queued local ops on top so
 * unsynced edits are never clobbered by the server copy.
 */
export async function pullAll(): Promise<void> {
  if (!supabase || !session || !handlers) return;
  try {
    const [hs, cs, ps] = await Promise.all([
      supabase
        .from("habits")
        .select("id, name, category, priority, freq_per, freq_target, created_local_date, archived_at, sort_order")
        .is("archived_at", null)
        .order("sort_order", { ascending: true, nullsFirst: false }),
      supabase.from("completions").select("habit_id, local_date, count, note"),
      supabase.from("pause_periods").select("id, habit_id, start_local_date, end_local_date"),
    ]);
    if (hs.error || cs.error || ps.error) throw hs.error ?? cs.error ?? ps.error;

    const habits = (hs.data as HabitRow[]).map(rowToHabit);
    const comps: CompMap = {};
    for (const r of cs.data as CompletionRow[]) {
      const byDay = (comps[r.habit_id] ??= {});
      byDay[r.local_date] = r.note ? { n: r.count, note: r.note } : { n: r.count };
    }
    const pauses = (ps.data as PausePeriodRow[]).map(rowToPause);

    const snap: Snapshot = { habits, comps, pauses };
    for (const op of queue) applyOpToSnapshot(snap, op);
    handlers.hydrate(snap);
  } catch (e) {
    // offline or transient server issue — cached/local state stays authoritative
    console.warn("pull failed", e);
  }
}

function applyOpToSnapshot(snap: Snapshot, op: Op): void {
  switch (op.kind) {
    case "habit-upsert": {
      const i = snap.habits.findIndex((h) => h.id === op.habit.id);
      if (i >= 0) snap.habits[i] = op.habit;
      else snap.habits.push(op.habit);
      break;
    }
    case "habit-archive":
      snap.habits = snap.habits.filter((h) => h.id !== op.id);
      break;
    case "comp-upsert": {
      const byDay = (snap.comps[op.habitId] ??= {});
      byDay[op.k] = op.note ? { n: op.n, note: op.note } : { n: op.n };
      break;
    }
    case "pause-upsert": {
      const i = snap.pauses.findIndex((p) => p.id === op.pause.id);
      if (i >= 0) snap.pauses[i] = op.pause;
      else snap.pauses.push(op.pause);
      break;
    }
    case "pause-delete":
      snap.pauses = snap.pauses.filter((p) => p.id !== op.id);
      break;
  }
}

/* ---------------- outbox ---------------- */

export function enqueue(op: Op): void {
  if (!hasSupabase) return;
  const key = coalesceKey(op);
  const idx = key ? queue.findIndex((q) => coalesceKey(q) === key) : -1;
  if (idx >= 0) queue[idx] = op; // newer write wins, order preserved
  else queue.push(op);
  setPending();
  persistQueue();
  void flush();
}

async function execOp(op: Op): Promise<void> {
  if (!supabase) return;
  switch (op.kind) {
    case "habit-upsert": {
      const h = op.habit;
      const row = {
        id: h.id,
        name: h.name,
        category: h.category,
        priority: h.priority,
        freq_per: h.freq.per,
        freq_target: h.freq.target,
        created_local_date: h.createdKey,
        sort_order: h.sortOrder,
      };
      const { error } = await supabase.from("habits").upsert(row, { onConflict: "id" });
      if (error) throw error;
      break;
    }
    case "habit-archive": {
      const { error } = await supabase.from("habits").update({ archived_at: op.at }).eq("id", op.id);
      if (error) throw error;
      break;
    }
    case "comp-upsert": {
      const { error } = await supabase.from("completions").upsert(
        {
          habit_id: op.habitId,
          local_date: op.k,
          tz: op.tz,
          count: op.n,
          note: op.note,
          updated_at: op.updatedAt,
        },
        { onConflict: "habit_id,local_date" }
      );
      if (error) throw error;
      break;
    }
    case "pause-upsert": {
      const p = op.pause;
      const { error } = await supabase.from("pause_periods").upsert(
        { id: p.id, habit_id: p.habitId, start_local_date: p.startKey, end_local_date: p.endKey },
        { onConflict: "id" }
      );
      if (error) throw error;
      break;
    }
    case "pause-delete": {
      const { error } = await supabase.from("pause_periods").delete().eq("id", op.id);
      if (error) throw error;
      break;
    }
  }
}

/** transient (network / 5xx / auth-refresh) → retry later; else drop */
function isRetryable(e: unknown): boolean {
  if (e instanceof TypeError) return true; // fetch network failure
  const err = e as { status?: number; code?: string; message?: string };
  if (typeof err.status === "number") return err.status >= 500 || err.status === 401 || err.status === 429;
  if (err.message?.toLowerCase().includes("fetch")) return true;
  return false;
}

async function flush(): Promise<void> {
  if (flushing || !supabase || !session) return;
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  flushing = true;
  try {
    while (queue.length > 0) {
      const op = queue[0]!;
      try {
        await execOp(op);
        queue.shift();
        setPending();
        persistQueue();
      } catch (e) {
        if (isRetryable(e)) break; // keep queued, retry on next kick
        console.error("dropping unsyncable op", op, e);
        queue.shift();
        setPending();
        persistQueue();
      }
    }
  } finally {
    flushing = false;
  }
}

/** on regained connectivity / app resume: flush, then refresh when clean */
export function kickSync(): void {
  void (async () => {
    await flush();
    if (queue.length === 0) await pullAll();
  })();
}

export function persistSnapshot(snap: Snapshot): void {
  if (hasSupabase) void idbSet("snapshot", snap);
}

/* ---------------- auth ---------------- */

const NOT_CONFIGURED = "Supabase is not configured — set VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.";

export async function signInWithPassword(email: string, password: string): Promise<{ error?: string }> {
  if (!supabase) return { error: NOT_CONFIGURED };
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  // onAuthStateChange(SIGNED_IN) drives hydration; nothing to do on success
  return error ? { error: error.message } : {};
}

export async function signUpWithPassword(email: string, password: string): Promise<{ error?: string }> {
  if (!supabase) return { error: NOT_CONFIGURED };
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return { error: error.message };
  // With email confirmation disabled, signUp returns a live session and
  // fires SIGNED_IN. If confirmation is still on, no session comes back —
  // tell the user to turn it off (a magic-link confirm reintroduces the
  // very cross-browser problem we moved away from).
  if (!data.session) {
    return {
      error:
        "Account created but not signed in. Disable “Confirm email” in Supabase → Authentication → Providers → Email, then sign in.",
    };
  }
  return {};
}

export async function signOutUser(): Promise<void> {
  queue = [];
  setPending();
  await idbClear();
  await supabase?.auth.signOut();
}
