import type { FocusSession, Segment, Task } from "@/types";
import { addDays, daysBetween, startOfDayMs, startOfWeek, toDateKey, type WeekStart } from "@/lib/date";
import { sumSegments } from "@/lib/timer/engine";

/** Focus time counts unless the session was discarded. */
export const countsAsFocus = (session: FocusSession) =>
  session.kind === "focus" && session.status !== "abandoned";

export const isCompletedFocus = (session: FocusSession) =>
  session.kind === "focus" && session.status === "completed";

export const sessionMs = (session: FocusSession) => sumSegments(session.segments);

/** Focus milliseconds per day. A session running past midnight is split. */
export function focusMsByDay(sessions: readonly FocusSession[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const session of sessions) {
    if (!countsAsFocus(session)) continue;
    for (const segment of session.segments) {
      let cursor = segment.start;
      while (cursor < segment.end) {
        const day = toDateKey(cursor);
        const end = Math.min(segment.end, startOfDayMs(addDays(day, 1)));
        totals.set(day, (totals.get(day) ?? 0) + end - cursor);
        cursor = end;
      }
    }
  }
  return totals;
}

function countByDay(timestamps: readonly number[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const timestamp of timestamps) {
    const day = toDateKey(timestamp);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return counts;
}

export interface DayStats {
  date: string;
  focusMs: number;
  sessions: number;
  tasks: number;
}

export type DayIndex = (date: string) => DayStats;

/** Builds a lookup of everything that happened on each day. */
export function indexDays(sessions: readonly FocusSession[], tasks: readonly Task[]): DayIndex {
  const focus = focusMsByDay(sessions);
  const completed = countByDay(sessions.filter(isCompletedFocus).map((s) => s.endedAt));
  const done = countByDay(tasks.flatMap((t) => (t.completedAt === null ? [] : [t.completedAt])));
  return (date) => ({
    date,
    focusMs: focus.get(date) ?? 0,
    sessions: completed.get(date) ?? 0,
    tasks: done.get(date) ?? 0,
  });
}

/** The last `count` days, oldest first, ending on `end`. */
export function dailySeries(index: DayIndex, end: string, count: number): DayStats[] {
  return Array.from({ length: count }, (_, i) => index(addDays(end, i - count + 1)));
}

/** The last `count` calendar weeks, oldest first. `date` is the week's first day. */
export function weeklySeries(
  index: DayIndex,
  today: string,
  count: number,
  weekStart: WeekStart,
): DayStats[] {
  const current = startOfWeek(today, weekStart);
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(current, (i - count + 1) * 7);
    const days = dailySeries(index, addDays(date, 6), 7);
    return {
      date,
      focusMs: days.reduce((sum, day) => sum + day.focusMs, 0),
      sessions: days.reduce((sum, day) => sum + day.sessions, 0),
      tasks: days.reduce((sum, day) => sum + day.tasks, 0),
    };
  });
}

/** First day with any recorded focus or completed task. */
export function firstActiveDay(
  sessions: readonly FocusSession[],
  tasks: readonly Task[],
): string | null {
  const days = [
    ...focusMsByDay(sessions).keys(),
    ...tasks.flatMap((t) => (t.completedAt === null ? [] : [toDateKey(t.completedAt)])),
  ].sort();
  return days[0] ?? null;
}

export interface Consistency {
  /** Consecutive focus days up to today. Today not being done yet does not break it. */
  currentStreak: number;
  longestStreak: number;
  activeDays: number;
  /** Days measured: up to 28, but never from before the first recorded day. */
  windowDays: number;
}

export function consistency(sessions: readonly FocusSession[], today: string): Consistency {
  const days = [...focusMsByDay(sessions).keys()].filter((day) => day <= today).sort();
  if (days.length === 0) {
    return { currentStreak: 0, longestStreak: 0, activeDays: 0, windowDays: 0 };
  }
  let longest = 0;
  let run = 0;
  days.forEach((day, i) => {
    run = i > 0 && daysBetween(days[i - 1], day) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  const sinceLast = daysBetween(days[days.length - 1], today);
  const windowDays = Math.min(28, daysBetween(days[0], today) + 1);
  const windowStart = addDays(today, 1 - windowDays);
  return {
    currentStreak: sinceLast <= 1 ? run : 0,
    longestStreak: longest,
    activeDays: days.filter((day) => day >= windowStart).length,
    windowDays,
  };
}

/** 0 to 1. */
export function progress(value: number, goal: number): number {
  return goal <= 0 ? 0 : Math.min(1, Math.max(0, value / goal));
}

export interface DayBlock {
  /** Minutes after midnight. */
  start: number;
  end: number;
}

const minuteOfDay = (ms: number) => {
  const date = new Date(ms);
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
};

/** The parts of the given stretches that fall on one day. */
export function blocksOnDay(segments: readonly Segment[], date: string): DayBlock[] {
  const dayStart = startOfDayMs(date);
  const dayEnd = startOfDayMs(addDays(date, 1));
  return segments
    .filter(({ start, end }) => end > dayStart && start < dayEnd)
    .map(({ start, end }) => ({
      start: start <= dayStart ? 0 : minuteOfDay(start),
      end: end >= dayEnd ? 1440 : minuteOfDay(end),
    }));
}
