"use client";
import { useEffect, useState } from "react";

/**
 * Simple live query hook: runs the querier immediately and whenever storage changes.
 * Uses a custom event bus + storage event for reactivity.
 */
type Listener = () => void;
const listeners = new Set<Listener>();
if (typeof window !== "undefined") {
  // Fire events on IndexedDB mutations via broadcast to other tabs too
  window.addEventListener("useplayer:data-changed", () => {
    listeners.forEach((l) => l());
  });
}
export function notifyDataChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("useplayer:data-changed"));
}

export function useLiveQuery<T>(
  querier: () => Promise<T> | T,
  deps: React.DependencyList = [],
  initial?: T
): T | undefined {
  const [data, setData] = useState<T | undefined>(initial);

  useEffect(() => {
    let cancelled = false;
    const execute = async () => {
      try {
        const result = await querier();
        if (!cancelled) setData(result);
      } catch (e) {
        console.warn("Live query failed", e);
      }
    };
    execute();
    const l = () => execute();
    listeners.add(l);
    return () => {
      cancelled = true;
      listeners.delete(l);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return data;
}
