import { useSyncExternalStore } from "react";
import { getState, subscribe, type AppState } from "./store";

export function useApp(): AppState {
  return useSyncExternalStore(subscribe, getState);
}
