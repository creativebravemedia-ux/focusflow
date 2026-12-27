import type { ActiveTimer, FocusSession, Segment, SessionKind, UserSettings } from "@/types";
import { HOUR_MS, MINUTE_MS } from "@/lib/duration";

/**
 * The timer never counts ticks. It stores when each running stretch began and
 * derives everything from the current time, so a throttled tab, a refresh or a
 * sleeping computer cannot make it drift.
 *
 * Every function here is pure: `now` is always passed in.
 */

/** Sessions stopped before this are treated as false starts and not recorded. */
export const MIN_RECORDED_MS = MINUTE_MS;

/** A timer left paused for this long is closed as abandoned. */
export const STALE_PAUSE_MS = 12 * HOUR_MS;

export interface StartOptions {
  sessionId: string;
  kind: SessionKind;
  plannedMs: number;
  taskId: string | null;
  taskTitle: string | null;
}

export function createTimer(options: StartOptions, now: number): ActiveTimer {
  return { id: "active", ...options, startedAt: now, segments: [], runningSince: now };
}

export function sumSegments(segments: readonly Segment[]): number {
  return segments.reduce((total, { start, end }) => total + (end - start), 0);
}

export const isRunning = (timer: ActiveTimer) => timer.runningSince !== null;

export function elapsedMs(timer: ActiveTimer, now: number): number {
  // max(0) guards against the system clock being moved backwards.
  const current = timer.runningSince === null ? 0 : Math.max(0, now - timer.runningSince);
  return Math.min(timer.plannedMs, sumSegments(timer.segments) + current);
}

export const remainingMs = (timer: ActiveTimer, now: number) =>
  timer.plannedMs - elapsedMs(timer, now);

/** The exact moment the timer reaches zero, or null while paused. */
export function dueAt(timer: ActiveTimer): number | null {
  if (timer.runningSince === null) return null;
  return timer.runningSince + timer.plannedMs - sumSegments(timer.segments);
}

export function isDue(timer: ActiveTimer, now: number): boolean {
  const due = dueAt(timer);
  return due !== null && now >= due;
}

function closeSegment(timer: ActiveTimer, end: number): Segment[] {
  if (timer.runningSince === null) return timer.segments;
  const safeEnd = Math.max(timer.runningSince, end);
  if (safeEnd === timer.runningSince) return timer.segments;
  return [...timer.segments, { start: timer.runningSince, end: safeEnd }];
}

export function pauseTimer(timer: ActiveTimer, now: number): ActiveTimer {
  return { ...timer, segments: closeSegment(timer, now), runningSince: null };
}

export function resumeTimer(timer: ActiveTimer, now: number): ActiveTimer {
  return timer.runningSince === null ? { ...timer, runningSince: now } : timer;
}

function toSession(
  timer: ActiveTimer,
  status: FocusSession["status"],
  end: number,
): FocusSession {
  const segments = closeSegment(timer, end);
  const lastEnd = segments.at(-1)?.end ?? timer.startedAt;
  return {
    id: timer.sessionId,
    kind: timer.kind,
    status,
    taskId: timer.taskId,
    taskTitle: timer.taskTitle,
    plannedMs: timer.plannedMs,
    segments,
    startedAt: timer.startedAt,
    endedAt: Math.max(timer.startedAt, lastEnd),
  };
}

/**
 * Closes a timer that finished, or was forgotten, while nobody was watching.
 * The session ends when the timer reached zero, not when it was noticed.
 */
export function settleTimer(timer: ActiveTimer, now: number): FocusSession | null {
  const due = dueAt(timer);
  if (due !== null) return now >= due ? toSession(timer, "completed", due) : null;
  const pausedAt = timer.segments.at(-1)?.end ?? timer.startedAt;
  return now - pausedAt >= STALE_PAUSE_MS ? toSession(timer, "abandoned", pausedAt) : null;
}

/**
 * Stops a timer by hand. "interrupted" keeps the time, "abandoned" discards it.
 * Returns null when it ran too briefly to be worth recording.
 */
export function stopTimer(
  timer: ActiveTimer,
  outcome: "interrupted" | "abandoned",
  now: number,
): FocusSession | null {
  const settled = settleTimer(timer, now);
  if (settled) return settled;
  if (elapsedMs(timer, now) < MIN_RECORDED_MS) return null;
  return toSession(timer, outcome, now);
}

export function plannedMsFor(kind: SessionKind, settings: UserSettings): number {
  const minutes = {
    focus: settings.focusMinutes,
    "short-break": settings.shortBreakMinutes,
    "long-break": settings.longBreakMinutes,
  }[kind];
  return minutes * MINUTE_MS;
}

/** Completed focus sessions since the last long break, from today's sessions. */
export function focusRunLength(todaysSessions: readonly FocusSession[]): number {
  const ordered = [...todaysSessions].sort((a, b) => a.endedAt - b.endedAt);
  let count = 0;
  for (const session of ordered) {
    if (session.status !== "completed") continue;
    if (session.kind === "focus") count += 1;
    if (session.kind === "long-break") count = 0;
  }
  return count;
}

/** What to suggest next: a break after a focus session, otherwise focus. */
export function suggestNextKind(
  todaysSessions: readonly FocusSession[],
  longBreakEvery: number,
): SessionKind {
  const last = [...todaysSessions]
    .filter((session) => session.status === "completed")
    .sort((a, b) => a.endedAt - b.endedAt)
    .at(-1);
  if (!last || last.kind !== "focus") return "focus";
  return focusRunLength(todaysSessions) % longBreakEvery === 0 ? "long-break" : "short-break";
}
