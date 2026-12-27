import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/database/db";
import { editPlan } from "@/lib/database/plans";
import { getSettings, updateSettings } from "@/lib/database/settings";
import { createTask } from "@/lib/database/tasks";
import { addToPlan } from "@/lib/planner/plan";
import { clearAllData, createBackup, importBackup, parseBackup } from "@/lib/export/backup";
import { at, makeSession, makeTask } from "./factories";

beforeEach(clearAllData);

async function seed() {
  const task = await createTask({ title: "Essay" });
  await db.sessions.add(
    makeSession(at(2026, 6, 1, 9), 25, { taskId: task.id, taskTitle: "Essay" }),
  );
  await editPlan("2026-06-01", (plan) => addToPlan(plan, [task.id]));
  await updateSettings({ name: "Ada" });
  return task;
}

describe("round trip", () => {
  it("restores everything after a wipe", async () => {
    await seed();
    const backup = await createBackup();
    await clearAllData();
    expect(await db.tasks.count()).toBe(0);
    const parsed = parseBackup(JSON.stringify(backup));
    if (!parsed.ok) throw new Error(parsed.error);
    await importBackup(parsed.backup, "replace");
    expect((await createBackup()).data).toEqual(backup.data);
  });
});

describe("validation", () => {
  it("explains what is wrong", async () => {
    await seed();
    const backup = await createBackup();
    const error = (value: unknown) => {
      const result = parseBackup(typeof value === "string" ? value : JSON.stringify(value));
      return result.ok ? null : result.error;
    };
    expect(error("{oops")).toContain("not valid JSON");
    expect(error({ hello: 1 })).toContain("not a FocusFlow backup");
    expect(error({ ...backup, version: 99 })).toContain("newer version");
    const bad = structuredClone(backup);
    bad.data.tasks[0].dueDate = "2026-02-31";
    expect(error(bad)).toContain("data.tasks.0.dueDate");
    const twice = structuredClone(backup);
    twice.data.tasks.push(twice.data.tasks[0]);
    expect(error(twice)).toContain("share an id");
  });
});

describe("importing", () => {
  it("merges by keeping the newest copy, and leaves settings alone", async () => {
    const task = await seed();
    const backup = await createBackup();
    backup.data.settings.name = "Someone else";
    backup.data.tasks = [
      { ...task, title: "Older edit", updatedAt: task.updatedAt - 1 },
      makeTask({ id: "new", title: "New" }),
    ];
    await importBackup(backup, "merge");
    expect((await db.tasks.toArray()).map((t) => t.title).sort()).toEqual(["Essay", "New"]);
    expect(await db.sessions.count()).toBe(1);
    expect((await getSettings()).name).toBe("Ada");
  });

  it("clears references to tasks that are not in the backup", async () => {
    await seed();
    const backup = await createBackup();
    backup.data.tasks = [];
    await importBackup(backup, "replace");
    expect((await db.sessions.toArray())[0].taskId).toBeNull();
    expect((await db.plans.toArray())[0].items).toEqual([]);
  });

  it("leaves existing data untouched when an import fails", async () => {
    await seed();
    const backup = await createBackup();
    backup.data.sessions.push(backup.data.sessions[0]);
    await expect(importBackup(backup, "replace")).rejects.toThrow();
    expect(await db.tasks.count()).toBe(1);
    expect(await db.sessions.count()).toBe(1);
  });
});
