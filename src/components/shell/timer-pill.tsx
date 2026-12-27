"use client";

import Link from "next/link";
import { useSeconds } from "@/hooks/use-clock";
import { useActiveTimer } from "@/hooks/use-data";
import { formatClock } from "@/lib/duration";
import { KIND_LABEL } from "@/lib/timer/announce";
import { isRunning, remainingMs } from "@/lib/timer/engine";
import { cn } from "@/lib/utils";

/** The running timer, visible from every page. */
export function TimerPill({ compact = false }: { compact?: boolean }) {
  const timer = useActiveTimer();
  const running = timer ? isRunning(timer) : false;
  const now = useSeconds(running);
  if (!timer) return null;

  const label = timer.taskTitle ?? KIND_LABEL[timer.kind];
  return (
    <Link
      href="/focus"
      aria-label={`${running ? "Running" : "Paused"} timer: ${label}`}
      className="flex min-h-9 items-center gap-2 rounded-lg bg-focus-soft px-2.5 font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span
        aria-hidden
        className={cn("size-2 shrink-0 rounded-full", running ? "bg-focus" : "border-2 border-focus")}
      />
      {!compact && <span className="min-w-0 flex-1 truncate">{label}</span>}
      <span className={cn("tabular-nums", compact && "text-xs")}>
        {formatClock(remainingMs(timer, now))}
      </span>
    </Link>
  );
}
