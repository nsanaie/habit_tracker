/**
 * App store: single source of truth for data state, with optimistic
 * writes. Every mutation applies to local state immediately, then hands
 * an Op to the sync layer (queued + flushed when online).
 */
import { addDaysKey, deviceTz, todayKey } from "../lib/dates";
import { getNote, isPausedOn } from "../lib/stats";
import type { CompMap, Habit, HabitDraft, PausePeriod } from "../lib/types";
import * as sync from "./sync";
import type { AuthStatus, Snapshot } from "./sync";

export interface AppState {
  status: AuthStatus;
  demo: boolean;
  userEmail: string | null;
  habits: Habit[];
  comps: CompMap;
  pauses: PausePeriod[];
  today: string;
  online: boolean;
  pending: number;
  authNotice: string | null;
}

let state: AppState = {
  status: "loading",
  demo: !sync.hasBackend,
  userEmail: null,
  habits: [],
  comps: {},
  pauses: [],
  today: todayKey(),
  online: typeof navigator === "undefined" ? true : navigator.onLine,
  pending: 0,
  authNotice: null,
};

const listeners = new Set<() => void>();

export const getState = (): AppState => state;

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function set(partial: Partial<AppState>): void {
  state = { ...state, ...partial };
  for (const fn of listeners) fn();
}

function setAndPersist(partial: Partial<AppState>): void {
  set(partial);
  sync.persistSnapshot({ habits: state.habits, comps: state.comps, pauses: state.pauses });
}

const newId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/* ---------------- init ---------------- */

let initialized = false;
export function initStore(): void {
  if (initialized) return;
  initialized = true;
  sync.initSync({
    hydrate: (data: Snapshot) => setAndPersist(data),
    setStatus: (status) => set({ status }),
    setUserEmail: (userEmail) => set({ userEmail }),
    setOnline: (online) => set({ online }),
    setPending: (pending) => set({ pending }),
    setAuthNotice: (authNotice) => set({ authNotice }),
  });
  if (typeof window !== "undefined") {
    window.addEventListener("online", () => {
      set({ online: true });
      sync.kickSync();
    });
    window.addEventListener("offline", () => set({ online: false }));
    const onResume = () => {
      if (document.visibilityState !== "visible") return;
      refreshDay();
      sync.kickSync();
    };
    document.addEventListener("visibilitychange", onResume);
    window.addEventListener("focus", onResume);
  }
}

/* ---------------- day rollover ---------------- */

/** re-derive "today" from device time (called on resume from background) */
export function refreshDay(): void {
  const t = todayKey();
  if (t !== state.today) set({ today: t });
}

/* ---------------- completions ---------------- */

function writeComp(hid: string, k: string, n: number, note: string): void {
  const entry = note ? { n, note } : { n };
  const byDay = { ...(state.comps[hid] ?? {}), [k]: entry };
  setAndPersist({ comps: { ...state.comps, [hid]: byDay } });
  sync.enqueue({
    kind: "comp-upsert",
    habitId: hid,
    k,
    n,
    note: note || null,
    tz: deviceTz(),
    updatedAt: new Date().toISOString(),
  });
}

export function setCount(hid: string, k: string, n: number): void {
  writeComp(hid, k, n, getNote(state.comps, hid, k));
}

/** tap behavior: daily cycles 0..target then wraps to 0; weekly toggles 0/1 */
export function toggle(h: Habit, k: string): void {
  const cur = state.comps[h.id]?.[k]?.n ?? 0;
  if (h.freq.per === "day") setCount(h.id, k, cur >= h.freq.target ? 0 : cur + 1);
  else setCount(h.id, k, cur > 0 ? 0 : 1);
}

export function saveNote(hid: string, k: string, note: string): void {
  writeComp(hid, k, state.comps[hid]?.[k]?.n ?? 0, note.trim());
}

/* ---------------- habits ---------------- */

export function saveHabit(draft: HabitDraft, editingId: string | null): void {
  let habit: Habit;
  if (editingId) {
    const existing = state.habits.find((h) => h.id === editingId);
    if (!existing) return;
    habit = { ...existing, ...draft };
    setAndPersist({ habits: state.habits.map((h) => (h.id === editingId ? habit : h)) });
  } else {
    const maxSort = state.habits.reduce((m, h) => Math.max(m, h.sortOrder ?? 0), -1);
    habit = { ...draft, id: newId(), createdKey: state.today, sortOrder: maxSort + 1 };
    setAndPersist({ habits: [...state.habits, habit] });
  }
  sync.enqueue({ kind: "habit-upsert", habit });
}

export function deleteHabit(hid: string): void {
  const { [hid]: _gone, ...comps } = state.comps;
  setAndPersist({
    habits: state.habits.filter((h) => h.id !== hid),
    comps,
    pauses: state.pauses.filter((p) => p.habitId !== hid),
  });
  sync.enqueue({ kind: "habit-archive", id: hid, at: new Date().toISOString() });
}

/* ---------------- pause periods ---------------- */

const openPauses = (hid: string | null): PausePeriod[] =>
  state.pauses.filter((p) => p.habitId === hid && p.endKey === null);

function openPause(hid: string | null): void {
  if (openPauses(hid).length > 0) return; // already paused
  const pause: PausePeriod = { id: newId(), habitId: hid, startKey: state.today, endKey: null };
  setAndPersist({ pauses: [...state.pauses, pause] });
  sync.enqueue({ kind: "pause-upsert", pause });
}

/**
 * Resuming closes the open period with yesterday's date so today counts
 * again. A period opened and closed the same day would cover nothing, so
 * it is deleted instead.
 */
function closePause(p: PausePeriod): void {
  const end = addDaysKey(state.today, -1);
  if (end < p.startKey) {
    setAndPersist({ pauses: state.pauses.filter((x) => x.id !== p.id) });
    sync.enqueue({ kind: "pause-delete", id: p.id });
  } else {
    const closed = { ...p, endKey: end };
    setAndPersist({ pauses: state.pauses.map((x) => (x.id === p.id ? closed : x)) });
    sync.enqueue({ kind: "pause-upsert", pause: closed });
  }
}

export function pauseHabit(hid: string): void {
  openPause(hid);
}

export function resumeHabit(hid: string): void {
  for (const p of openPauses(hid)) closePause(p);
}

/** trip mode: one global pause period covering every habit */
export function pauseAll(): void {
  openPause(null);
}

/** resume all: closes the global period and any per-habit open periods */
export function resumeAll(): void {
  for (const p of state.pauses.filter((x) => x.endKey === null)) closePause(p);
}

export const habitPausedOn = (h: Habit, k: string): boolean => isPausedOn(h.id, k, state.pauses);

/* ---------------- auth ---------------- */

export async function signIn(email: string): Promise<{ error?: string }> {
  const res = await sync.signInWithEmail(email);
  if (!res.error) set({ status: "sent", authNotice: null });
  return res;
}

export async function signOut(): Promise<void> {
  await sync.signOutUser();
  set({ status: "signedout", userEmail: null, habits: [], comps: {}, pauses: [] });
}
