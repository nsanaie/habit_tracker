/**
 * IndexedDB persistence (via `idb`): a snapshot of habits/completions/
 * pauses so a cold offline launch still shows data, plus the outbox
 * queue so pending writes survive restarts.
 */
import { openDB, type IDBPDatabase } from "idb";

const DB_NAME = "form-habits";
const STORE = "kv";

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB(): Promise<IDBPDatabase> {
  dbPromise ??= openDB(DB_NAME, 1, {
    upgrade(db) {
      db.createObjectStore(STORE);
    },
  });
  return dbPromise;
}

export async function idbGet<T>(key: string): Promise<T | undefined> {
  try {
    return (await (await getDB()).get(STORE, key)) as T | undefined;
  } catch (e) {
    console.warn("idb read failed", e);
    return undefined;
  }
}

export async function idbSet(key: string, value: unknown): Promise<void> {
  try {
    await (await getDB()).put(STORE, value, key);
  } catch (e) {
    console.warn("idb write failed", e);
  }
}

export async function idbClear(): Promise<void> {
  try {
    await (await getDB()).clear(STORE);
  } catch (e) {
    console.warn("idb clear failed", e);
  }
}
