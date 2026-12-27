"use client";

import { usePathname } from "next/navigation";
import { useEffect, useEffectEvent } from "react";
import { NAV_ITEMS } from "@/components/shell/navigation";
import { useSeconds } from "@/hooks/use-clock";
import { useActiveTimer } from "@/hooks/use-data";
import { useSettings } from "@/hooks/use-settings";
import { settleActiveTimer } from "@/lib/database/timer";
import { formatClock } from "@/lib/duration";
import { announceSession, KIND_LABEL } from "@/lib/timer/announce";
import { isRunning, remainingMs, settleTimer } from "@/lib/timer/engine";

/**
 * Closes the timer when it runs out, on any page. The interval only decides
 * when to look; the engine works out what happened from timestamps.
 */
export function TimerWatcher() {
  const settings = useSettings();
  const timer = useActiveTimer();
  const pathname = usePathname();
  const running = timer ? isRunning(timer) : false;
  const now = useSeconds(running);

  const check = useEffectEvent(async () => {
    if (!timer || !settleTimer(timer, Date.now())) return;
    try {
      const session = await settleActiveTimer();
      if (session) announceSession(session, settings);
    } catch (error) {
      // The timer is still stored, so the next tick tries again.
      console.error("Could not record the finished session", error);
    }
  });

  useEffect(() => {
    void check();
  }, [timer, now]);

  useEffect(() => {
    const onWake = () => void check();
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    return () => {
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
    };
  }, []);

  const page = NAV_ITEMS.find((item) => item.href === pathname)?.label ?? "FocusFlow";
  const title =
    timer && running
      ? `${formatClock(remainingMs(timer, now))} · ${KIND_LABEL[timer.kind]}`
      : `${page} · FocusFlow`;
  useEffect(() => {
    document.title = title;
  }, [title]);

  return null;
}
