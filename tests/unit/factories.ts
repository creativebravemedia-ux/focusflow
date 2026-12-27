import type { FocusSession, Task } from "@/types";
import { MINUTE_MS } from "@/lib/duration";

let counter = 0;

/** Local time, months counted from 1. */
export const at = (year: number, month: number, day: number, hour = 0, minute = 0) =>
  new Date(year, month - 1, day, hour, minute).getTime();

export function makeTask(change: Partial<Task> = {}): Task {
  counter += 1;
  return {
    id: `task-${counter}`,
    title: `Task ${counter}`,
    description: "",
    priority: "medium",
    category: "",
    dueDate: null,
    status: "pending",
    completedAt: null,
    createdAt: counter,
    updatedAt: counter,
    ...change,
  };
}

export function makeSession(
  start: number,
  minutes: number,
  change: Partial<FocusSession> = {},
): FocusSession {
  counter += 1;
  const end = start + minutes * MINUTE_MS;
  return {
    id: `session-${counter}`,
    kind: "focus",
    status: "completed",
    taskId: null,
    taskTitle: null,
    plannedMs: minutes * MINUTE_MS,
    segments: [{ start, end }],
    startedAt: start,
    endedAt: end,
    ...change,
  };
}
