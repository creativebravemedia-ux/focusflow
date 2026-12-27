import type { DailyPlan, Priority, Task } from "@/types";
import { addDays, toDateKey } from "@/lib/date";

export type StatusFilter = "pending" | "completed" | "all";
export type DueFilter = "any" | "overdue" | "today" | "week" | "none";
export type TaskSort = "due" | "priority" | "newest" | "title";

export interface TaskFilters {
  search: string;
  status: StatusFilter;
  priority: Priority | "any";
  /** null means any category, "" means uncategorised. */
  category: string | null;
  due: DueFilter;
  sort: TaskSort;
}

export const DEFAULT_FILTERS: TaskFilters = {
  search: "",
  status: "pending",
  priority: "any",
  category: null,
  due: "any",
  sort: "due",
};

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

export const isOverdue = (task: Task, today: string) =>
  task.status === "pending" && task.dueDate !== null && task.dueDate < today;

const byDue = (a: Task, b: Task) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
const byPriority = (a: Task, b: Task) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
const byNewest = (a: Task, b: Task) => b.createdAt - a.createdAt;

const COMPARATORS: Record<TaskSort, (a: Task, b: Task) => number> = {
  due: (a, b) => byDue(a, b) || byPriority(a, b) || byNewest(a, b),
  priority: (a, b) => byPriority(a, b) || byDue(a, b) || byNewest(a, b),
  newest: byNewest,
  title: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base", numeric: true }),
};

export function sortTasks(tasks: readonly Task[], sort: TaskSort): Task[] {
  return [...tasks].sort(COMPARATORS[sort]);
}

function matchesDue(task: Task, due: DueFilter, today: string): boolean {
  switch (due) {
    case "any":
      return true;
    case "none":
      return task.dueDate === null;
    case "overdue":
      return isOverdue(task, today);
    case "today":
      return task.dueDate === today;
    case "week":
      return task.dueDate !== null && task.dueDate >= today && task.dueDate <= addDays(today, 6);
  }
}

export function filterTasks(tasks: readonly Task[], filters: TaskFilters, today: string): Task[] {
  const words = filters.search.toLowerCase().split(/\s+/).filter(Boolean);
  const matching = tasks.filter((task) => {
    if (filters.status !== "all" && task.status !== filters.status) return false;
    if (filters.priority !== "any" && task.priority !== filters.priority) return false;
    if (filters.category !== null && task.category !== filters.category) return false;
    if (!matchesDue(task, filters.due, today)) return false;
    const text = `${task.title} ${task.description} ${task.category}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  return sortTasks(matching, filters.sort);
}

export function listCategories(tasks: readonly Task[]): string[] {
  return [...new Set(tasks.map((task) => task.category).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
}

export interface TodayOverview {
  /** Pending first, then what was finished today. */
  tasks: Task[];
  done: number;
  total: number;
}

/** Today's work: overdue, due today, planned for today, or finished today. */
export function todayOverview(
  tasks: readonly Task[],
  plan: DailyPlan | null,
  today: string,
): TodayOverview {
  const planned = new Set(plan?.items.map((item) => item.taskId));
  const pending = tasks.filter(
    (task) =>
      task.status === "pending" &&
      ((task.dueDate !== null && task.dueDate <= today) || planned.has(task.id)),
  );
  const done = tasks.filter(
    (task) => task.completedAt !== null && toDateKey(task.completedAt) === today,
  );
  return {
    tasks: [
      ...sortTasks(pending, "priority"),
      ...[...done].sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0)),
    ],
    done: done.length,
    total: pending.length + done.length,
  };
}

export function upcomingTasks(tasks: readonly Task[], today: string): Task[] {
  return sortTasks(
    tasks.filter((t) => t.status === "pending" && t.dueDate !== null && t.dueDate > today),
    "due",
  );
}

export function highPriorityTasks(tasks: readonly Task[]): Task[] {
  return sortTasks(
    tasks.filter((t) => t.status === "pending" && t.priority === "high"),
    "due",
  );
}
