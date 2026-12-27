import type { Task, TaskInput } from "@/types";
import { taskInputSchema } from "@/lib/validation/schemas";
import { removeFromPlan } from "@/lib/planner/plan";
import { db } from "./db";

export const EMPTY_TASK: TaskInput = {
  title: "",
  description: "",
  priority: "medium",
  category: "",
  dueDate: null,
};

export async function createTask(input: Partial<TaskInput>): Promise<Task> {
  const now = Date.now();
  const task: Task = {
    ...taskInputSchema.parse({ ...EMPTY_TASK, ...input }),
    id: crypto.randomUUID(),
    status: "pending",
    completedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.tasks.add(task);
  return task;
}

export async function updateTask(id: string, input: TaskInput): Promise<void> {
  const changed = await db.tasks.update(id, {
    ...taskInputSchema.parse(input),
    updatedAt: Date.now(),
  });
  if (changed === 0 && !(await db.tasks.get(id))) throw new Error("This task no longer exists.");
}

export async function setTaskCompleted(id: string, completed: boolean): Promise<void> {
  const now = Date.now();
  await db.tasks.update(id, {
    status: completed ? "completed" : "pending",
    completedAt: completed ? now : null,
    updatedAt: now,
  });
}

/** Deletes a task and its plan entries. Focus history keeps the time and title. */
export async function deleteTask(id: string): Promise<void> {
  await db.transaction("rw", db.tasks, db.plans, db.sessions, db.activeTimer, async () => {
    await db.tasks.delete(id);
    await db.sessions.where("taskId").equals(id).modify({ taskId: null });
    const timer = await db.activeTimer.get("active");
    if (timer?.taskId === id) await db.activeTimer.put({ ...timer, taskId: null });
    const affected = await db.plans
      .filter((plan) => plan.items.some((item) => item.taskId === id))
      .toArray();
    await db.plans.bulkPut(affected.map((plan) => removeFromPlan(plan, id)));
  });
}
