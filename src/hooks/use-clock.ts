"use client";

import { useSyncExternalStore } from "react";
import { toDateKey } from "@/lib/date";

function everyInterval(ms: number, listener: () => void): () => void {
  const interval = setInterval(listener, ms);
  // Catch up at once when the tab or the computer wakes.
  document.addEventListener("visibilitychange", listener);
  window.addEventListener("focus", listener);
  return () => {
    clearInterval(interval);
    document.removeEventListener("visibilitychange", listener);
    window.removeEventListener("focus", listener);
  };
}

const eachSecond = (listener: () => void) => everyInterval(1000, listener);
const eachMinute = (listener: () => void) => everyInterval(15_000, listener);
const never = () => () => {};

/** The current time, rounded down so React sees a stable value within a step. */
const secondNow = () => Math.floor(Date.now() / 1000) * 1000;
const minuteNow = () => Math.floor(Date.now() / 60_000) * 60_000;
const today = () => toDateKey(new Date());

/** Ticks every second while `active`; otherwise costs nothing. */
export function useSeconds(active: boolean): number {
  return useSyncExternalStore(active ? eachSecond : never, secondNow, () => 0);
}

export function useMinute(): number {
  return useSyncExternalStore(eachMinute, minuteNow, () => 0);
}

/** Today's date key. Changes by itself at midnight. */
export function useToday(): string {
  return useSyncExternalStore(eachMinute, today, () => "1970-01-01");
}
