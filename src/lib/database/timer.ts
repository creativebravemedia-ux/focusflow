import type { FocusSession, SessionKind } from "@/types";
import {
  createTimer,
  pauseTimer,
  resumeTimer,
  settleTimer,
  stopTimer,
} from "@/lib/timer/engine";
import { db } from "./db";

/**
 * The active timer lives in IndexedDB, so every tab shares one timer. Each
 * action runs in a transaction: if two tabs notice the end at the same moment,
 * only one of them finds the timer still there and records the session.
 */
const inTimerTransaction = <T>(work: () => Promise<T>) =>
  db.transaction("rw", db.activeTimer, db.sessions, db.tasks, work);

async function finish(session: FocusSession | null): Promise<FocusSession | null> {
  await db.activeTimer.delete("active");
  if (session) await db.sessions.put(session);
  return session;
}

/** Records the active timer if it has run out. Returns the session if so. */
export async function settleActiveTimer(now = Date.now()): Promise<FocusSession | null> {
  return inTimerTransaction(async () => {
    const timer = await db.activeTimer.get("active");
    const session = timer ? settleTimer(timer, now) : null;
    return session ? finish(session) : null;
  });
}

export async function startActiveTimer(
  options: { kind: SessionKind; plannedMs: number; taskId: string | null },
  now = Date.now(),
): Promise<void> {
  await inTimerTransaction(async () => {
    const existing = await db.activeTimer.get("active");
    if (existing) {
      const settled = settleTimer(existing, now);
      if (!settled) throw new Error("A timer is already running.");
      await finish(settled);
    }
    const task = options.taskId ? await db.tasks.get(options.taskId) : undefined;
    await db.activeTimer.put(
      createTimer(
        {
          sessionId: crypto.randomUUID(),
          kind: options.kind,
          plannedMs: options.plannedMs,
          taskId: task?.id ?? null,
          taskTitle: task?.title ?? null,
        },
        now,
      ),
    );
  });
}

/** Resolves to a session when the timer turned out to be finished already. */
export async function pauseActiveTimer(now = Date.now()): Promise<FocusSession | null> {
  return inTimerTransaction(async () => {
    const timer = await db.activeTimer.get("active");
    if (!timer) return null;
    const settled = settleTimer(timer, now);
    if (settled) return finish(settled);
    await db.activeTimer.put(pauseTimer(timer, now));
    return null;
  });
}

export async function resumeActiveTimer(now = Date.now()): Promise<void> {
  await inTimerTransaction(async () => {
    const timer = await db.activeTimer.get("active");
    if (timer) await db.activeTimer.put(resumeTimer(timer, now));
  });
}

export async function stopActiveTimer(
  outcome: "interrupted" | "abandoned",
  now = Date.now(),
): Promise<FocusSession | null> {
  return inTimerTransaction(async () => {
    const timer = await db.activeTimer.get("active");
    return timer ? finish(stopTimer(timer, outcome, now)) : null;
  });
}

export async function assignActiveTimerTask(taskId: string | null): Promise<void> {
  await inTimerTransaction(async () => {
    const timer = await db.activeTimer.get("active");
    if (!timer) return;
    const task = taskId ? await db.tasks.get(taskId) : undefined;
    await db.activeTimer.put({
      ...timer,
      taskId: task?.id ?? null,
      taskTitle: task?.title ?? null,
    });
  });
}

export async function deleteSession(id: string): Promise<void> {
  await db.sessions.delete(id);
}
