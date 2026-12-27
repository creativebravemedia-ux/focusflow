import { z } from "zod";
import type { DailyPlan, FocusSession, Task } from "@/types";
import { db } from "@/lib/database/db";
import { getSettings } from "@/lib/database/settings";
import {
  dailyPlanSchema,
  focusSessionSchema,
  taskSchema,
  userSettingsSchema,
} from "@/lib/validation/schemas";

export const BACKUP_FORMAT = "focusflow-backup";
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

const uniqueBy = <T>(key: (row: T) => string) => (rows: T[]) =>
  new Set(rows.map(key)).size === rows.length;

export const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.iso.datetime(),
  data: z.object({
    tasks: z.array(taskSchema).refine(uniqueBy<Task>((t) => t.id), { error: "Two tasks share an id." }),
    sessions: z
      .array(focusSessionSchema)
      .refine(uniqueBy<FocusSession>((s) => s.id), { error: "Two sessions share an id." }),
    plans: z
      .array(dailyPlanSchema)
      .refine(uniqueBy<DailyPlan>((p) => p.date), { error: "Two plans share a date." }),
    settings: userSettingsSchema,
  }),
});

export type Backup = z.infer<typeof backupSchema>;

export async function createBackup(): Promise<Backup> {
  return db.transaction("r", db.tasks, db.sessions, db.plans, db.settings, async () => ({
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      tasks: await db.tasks.toArray(),
      sessions: await db.sessions.toArray(),
      plans: await db.plans.toArray(),
      settings: await getSettings(),
    },
  }));
}

export type ParseResult = { ok: true; backup: Backup } | { ok: false; error: string };

/** Checks a file's text completely before anything touches the database. */
export function parseBackup(text: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }
  const header = z.object({ format: z.literal(BACKUP_FORMAT), version: z.number() }).safeParse(json);
  if (!header.success) return { ok: false, error: "This is not a FocusFlow backup." };
  if (header.data.version > BACKUP_VERSION) {
    return { ok: false, error: "This backup comes from a newer version of FocusFlow. Update first." };
  }
  const result = backupSchema.safeParse(json);
  if (result.success) return { ok: true, backup: result.data };
  const [issue] = result.error.issues;
  const more = result.error.issues.length - 1;
  return {
    ok: false,
    error:
      `Problem at ${issue.path.join(".") || "the top level"}: ${issue.message}` +
      (more > 0 ? ` (and ${more} more)` : ""),
  };
}

export type ImportMode = "merge" | "replace";

/** Keeps incoming rows that are new, or newer than what is stored. */
function pickNewer<T extends { updatedAt: number }>(
  incoming: T[],
  stored: T[],
  key: (row: T) => string,
): T[] {
  const existing = new Map(stored.map((row) => [key(row), row.updatedAt]));
  return incoming.filter((row) => row.updatedAt > (existing.get(key(row)) ?? -1));
}

/** Clears references to tasks that do not exist. */
async function repairReferences(): Promise<void> {
  const ids = new Set(await db.tasks.toCollection().primaryKeys());
  await db.sessions
    .filter((session) => session.taskId !== null && !ids.has(session.taskId))
    .modify({ taskId: null });
  await db.plans.toCollection().modify((plan) => {
    plan.items = plan.items.filter((item) => ids.has(item.taskId));
    plan.priorities = plan.priorities.filter((id) => plan.items.some((i) => i.taskId === id));
  });
}

/**
 * merge: adds to what is here; the most recently edited copy wins and your
 * settings stay. replace: swaps everything for the backup. Either way it is one
 * transaction, so a failure leaves existing data untouched.
 */
export async function importBackup({ data }: Backup, mode: ImportMode): Promise<void> {
  await db.transaction("rw", db.tables, async () => {
    if (mode === "replace") {
      await Promise.all(db.tables.map((table) => table.clear()));
      await db.tasks.bulkAdd(data.tasks);
      await db.sessions.bulkAdd(data.sessions);
      await db.plans.bulkAdd(data.plans);
      // Permission belongs to this browser, so notifications are opted into again.
      await db.settings.put({ ...data.settings, notifications: false });
    } else {
      await db.tasks.bulkPut(pickNewer(data.tasks, await db.tasks.toArray(), (t) => t.id));
      await db.plans.bulkPut(pickNewer(data.plans, await db.plans.toArray(), (p) => p.date));
      const known = new Set(await db.sessions.toCollection().primaryKeys());
      await db.sessions.bulkAdd(data.sessions.filter((session) => !known.has(session.id)));
    }
    await repairReferences();
  });
}

export async function clearAllData(): Promise<void> {
  await db.transaction("rw", db.tables, () =>
    Promise.all(db.tables.map((table) => table.clear())),
  );
}
