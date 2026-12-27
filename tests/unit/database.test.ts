import Dexie from "dexie";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/database/db";
import { applyMigrations, MIGRATIONS } from "@/lib/database/migrations";
import { editPlan } from "@/lib/database/plans";
import { DEFAULT_SETTINGS, getSettings, repairSettings, updateSettings } from "@/lib/database/settings";
import { createTask, deleteTask, EMPTY_TASK, setTaskCompleted, updateTask } from "@/lib/database/tasks";
import {
  pauseActiveTimer,
  settleActiveTimer,
  startActiveTimer,
  stopActiveTimer,
} from "@/lib/database/timer";
import { MINUTE_MS } from "@/lib/duration";
import { addToPlan, togglePriority } from "@/lib/planner/plan";
import { at } from "./factories";

beforeEach(async () => {
  await db.open();
  await Promise.all(db.tables.map((table) => table.clear()));
});

const T0 = at(2026, 6, 1, 9);
const FOCUS = { kind: "focus", plannedMs: 25 * MINUTE_MS } as const;

describe("tasks", () => {
  it("creates, edits, completes, reopens and deletes", async () => {
    const task = await createTask({ title: "  Draft  ", dueDate: "2026-06-01" });
    expect(task.title).toBe("Draft");
    await updateTask(task.id, { ...EMPTY_TASK, title: "Draft v2", priority: "high" });
    await setTaskCompleted(task.id, true);
    expect(await db.tasks.get(task.id)).toMatchObject({
      title: "Draft v2",
      priority: "high",
      dueDate: null,
      status: "completed",
      completedAt: expect.any(Number),
    });
    await setTaskCompleted(task.id, false);
    expect(await db.tasks.get(task.id)).toMatchObject({ status: "pending", completedAt: null });
    await deleteTask(task.id);
    expect(await db.tasks.count()).toBe(0);
  });

  it("refuses invalid input", async () => {
    await expect(createTask({ title: "   " })).rejects.toThrow();
    await expect(updateTask("nope", { ...EMPTY_TASK, title: "x" })).rejects.toThrow("no longer");
  });

  it("keeps focus history but clears plans when a task is deleted", async () => {
    const task = await createTask({ title: "Essay" });
    await editPlan("2026-06-01", (p) => togglePriority(addToPlan(p, [task.id]), task.id));
    await startActiveTimer({ ...FOCUS, taskId: task.id }, T0);
    await settleActiveTimer(T0 + FOCUS.plannedMs);
    await deleteTask(task.id);
    expect(await db.sessions.toArray()).toMatchObject([{ taskId: null, taskTitle: "Essay" }]);
    expect(await db.plans.get("2026-06-01")).toMatchObject({ items: [], priorities: [] });
  });
});

describe("timer storage", () => {
  it("allows one timer at a time", async () => {
    await startActiveTimer({ ...FOCUS, taskId: null }, T0);
    await expect(startActiveTimer({ ...FOCUS, taskId: null }, T0 + 1000)).rejects.toThrow(
      "already running",
    );
  });

  it("records one session when several tabs settle together", async () => {
    await startActiveTimer({ ...FOCUS, taskId: null }, T0);
    const later = T0 + 9 * 60 * MINUTE_MS;
    const results = await Promise.all([
      settleActiveTimer(later),
      settleActiveTimer(later),
      pauseActiveTimer(later),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await db.sessions.toArray()).toMatchObject([
      { status: "completed", endedAt: T0 + FOCUS.plannedMs },
    ]);
    expect(await db.activeTimer.count()).toBe(0);
  });

  it("survives the database being closed and reopened", async () => {
    await startActiveTimer({ ...FOCUS, taskId: null }, T0);
    db.close();
    await db.open();
    expect(await settleActiveTimer(T0 + MINUTE_MS)).toBeNull();
    const session = await stopActiveTimer("interrupted", T0 + 10 * MINUTE_MS);
    expect(session).toMatchObject({ status: "interrupted", endedAt: T0 + 10 * MINUTE_MS });
  });
});

describe("settings", () => {
  it("starts from defaults and validates changes", async () => {
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
    await updateSettings({ focusMinutes: 50 });
    expect((await getSettings()).focusMinutes).toBe(50);
    await expect(updateSettings({ focusMinutes: 0 })).rejects.toThrow();
    expect((await getSettings()).focusMinutes).toBe(50);
  });

  it("repairs only what is damaged", () => {
    expect(repairSettings({ ...DEFAULT_SETTINGS, name: "Ada", focusMinutes: "x" })).toEqual({
      ...DEFAULT_SETTINGS,
      name: "Ada",
    });
  });
});

describe("migrations", () => {
  const NAME = "migration-test";
  afterEach(() => Dexie.delete(NAME));

  it("upgrades existing rows in place", async () => {
    const before = new Dexie(NAME);
    applyMigrations(before, MIGRATIONS);
    await before.table("tasks").add({ id: "1", title: "Kept" });
    before.close();

    const after = new Dexie(NAME);
    applyMigrations(after, [
      ...MIGRATIONS,
      {
        version: 2,
        stores: { tasks: "id, starred" },
        upgrade: (tx) => tx.table("tasks").toCollection().modify({ starred: 0 }),
      },
    ]);
    expect(await after.table("tasks").toArray()).toEqual([{ id: "1", title: "Kept", starred: 0 }]);
    after.close();
  });

  it("keeps the old data when an upgrade fails", async () => {
    const before = new Dexie(NAME);
    applyMigrations(before, MIGRATIONS);
    await before.table("tasks").add({ id: "1", title: "Kept" });
    before.close();

    const broken = new Dexie(NAME);
    applyMigrations(broken, [
      ...MIGRATIONS,
      {
        version: 2,
        stores: {},
        upgrade: async (tx) => {
          await tx.table("tasks").clear();
          throw new Error("boom");
        },
      },
    ]);
    await expect(broken.open()).rejects.toThrow();
    broken.close();

    const again = new Dexie(NAME);
    applyMigrations(again, MIGRATIONS);
    expect(await again.table("tasks").count()).toBe(1);
    again.close();
  });

  it("rejects versions out of order", () => {
    const [first] = MIGRATIONS;
    expect(() => applyMigrations(new Dexie(NAME), [first, first])).toThrow("must come after");
  });
});
