"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/database/db";
import { startOfDayMs } from "@/lib/date";
import type { ActiveTimer, DailyPlan, FocusSession, Task } from "@/types";

/** Live reads. Each is undefined only while its first result is loading. */

export const useTasks = (): Task[] | undefined => useLiveQuery(() => db.tasks.toArray());

/** All sessions, newest first. */
export const useSessions = (): FocusSession[] | undefined =>
  useLiveQuery(() => db.sessions.orderBy("endedAt").reverse().toArray());

/** Sessions that ended on or after the start of the given day. */
export const useSessionsSince = (date: string): FocusSession[] | undefined =>
  useLiveQuery(
    () => db.sessions.where("endedAt").aboveOrEqual(startOfDayMs(date)).toArray(),
    [date],
  );

/** null when nothing is planned for the day. */
export const usePlan = (date: string): DailyPlan | null | undefined =>
  useLiveQuery(async () => (await db.plans.get(date)) ?? null, [date]);

/** null when no timer is active. */
export const useActiveTimer = (): ActiveTimer | null | undefined =>
  useLiveQuery(async () => (await db.activeTimer.get("active")) ?? null);
