"use client";

import { useCallback, useSyncExternalStore } from "react";

const listeners = new Map<string, Set<() => void>>();

/**
 * State persisted to localStorage. Read through useSyncExternalStore so the server and the
 * hydration render agree on `fallback`; the stored value applies right after, like a mount
 * effect used to do. `parse` must return a primitive so equal reads compare equal.
 */
export function useStoredState<T>(
  key: string,
  fallback: T,
  parse: (raw: string | null) => T,
  serialize: (value: T) => string,
): [T, (value: T) => void] {
  const subscribe = useCallback((cb: () => void) => {
    let set = listeners.get(key);
    if (!set) listeners.set(key, (set = new Set()));
    set.add(cb);
    return () => {
      set.delete(cb);
    };
  }, [key]);
  const value = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return parse(localStorage.getItem(key));
      } catch {
        return fallback;
      }
    },
    () => fallback,
  );
  const set = useCallback(
    (next: T) => {
      try {
        localStorage.setItem(key, serialize(next));
      } catch {}
      listeners.get(key)?.forEach((cb) => cb());
    },
    [key, serialize],
  );
  return [value, set];
}

const parseFlag = (raw: string | null) => raw === "1";
const serializeFlag = (v: boolean) => (v ? "1" : "0");

/** A "1"/"0" flag in localStorage. */
export function useStoredFlag(key: string): [boolean, (value: boolean) => void] {
  return useStoredState(key, false, parseFlag, serializeFlag);
}