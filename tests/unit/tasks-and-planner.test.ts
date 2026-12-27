import { describe, expect, it } from "vitest";
import {
  DEFAULT_FILTERS,
  filterTasks,
  listCategories,
  sortTasks,
  todayOverview,
  upcomingTasks,
} from "@/lib/tasks/selectors";
import {
  addToPlan,
  emptyPlan,
  layoutBlocks,
  removeFromPlan,
  scheduleItem,
  togglePriority,
  visibleHours,
} from "@/lib/planner/plan";
import { at, makeTask } from "./factories";

const TODAY = "2026-06-10";
const titles = (tasks: { title: string }[]) => tasks.map((t) => t.title);

describe("filtering and sorting", () => {
  const tasks = [
    makeTask({ title: "Write report", category: "Work", priority: "low", dueDate: "2026-06-12" }),
    makeTask({ title: "Buy milk", description: "whole, for the week", dueDate: "2026-06-09" }),
    makeTask({ title: "Call Sam", category: "Work", priority: "high" }),
    makeTask({ title: "Old one", status: "completed", completedAt: at(2026, 6, 1) }),
  ];
  const run = (change: Partial<typeof DEFAULT_FILTERS>) =>
    titles(filterTasks(tasks, { ...DEFAULT_FILTERS, ...change }, TODAY));

  it("shows pending tasks by due date, undated last", () => {
    expect(run({})).toEqual(["Buy milk", "Write report", "Call Sam"]);
  });
  it("searches every word across title, description and category", () => {
    expect(run({ search: "MILK whole" })).toEqual(["Buy milk"]);
    expect(run({ search: "work rep" })).toEqual(["Write report"]);
  });
  it("filters by status, due date, priority and category", () => {
    expect(run({ status: "completed" })).toEqual(["Old one"]);
    expect(run({ due: "overdue" })).toEqual(["Buy milk"]);
    expect(run({ due: "week" })).toEqual(["Write report"]);
    expect(run({ priority: "high", category: "Work" })).toEqual(["Call Sam"]);
    expect(run({ category: "" })).toEqual(["Buy milk"]);
  });
  it("sorts by priority without changing its input", () => {
    const before = titles(tasks);
    expect(titles(sortTasks(tasks, "priority"))[0]).toBe("Call Sam");
    expect(titles(tasks)).toEqual(before);
  });
  it("lists each category once", () => expect(listCategories(tasks)).toEqual(["Work"]));
});

describe("today", () => {
  it("collects overdue, due, planned and finished work", () => {
    const planned = makeTask({ title: "Planned" });
    const tasks = [
      planned,
      makeTask({ title: "Late", dueDate: "2026-06-01", priority: "high" }),
      makeTask({ title: "Later", dueDate: "2026-06-11" }),
      makeTask({ title: "Done", status: "completed", completedAt: at(2026, 6, 10, 8) }),
      makeTask({ title: "Done before", status: "completed", completedAt: at(2026, 6, 9, 8) }),
    ];
    const today = todayOverview(tasks, addToPlan(emptyPlan(TODAY, 0), [planned.id]), TODAY);
    expect(titles(today.tasks)).toEqual(["Late", "Planned", "Done"]);
    expect(today).toMatchObject({ done: 1, total: 3 });
    expect(titles(upcomingTasks(tasks, TODAY))).toEqual(["Later"]);
  });
});

describe("plans", () => {
  const plan = addToPlan(emptyPlan(TODAY, 0), ["a", "b", "c", "d", "a"]);

  it("adds each task once", () => {
    expect(plan.items.map((i) => i.taskId)).toEqual(["a", "b", "c", "d"]);
  });
  it("allows three priorities, only from planned tasks", () => {
    const full = ["a", "b", "c", "d"].reduce(togglePriority, plan);
    expect(full.priorities).toEqual(["a", "b", "c"]);
    expect(togglePriority(plan, "missing").priorities).toEqual([]);
    expect(togglePriority(full, "b").priorities).toEqual(["a", "c"]);
  });
  it("drops the priority along with the task", () => {
    expect(removeFromPlan(togglePriority(plan, "a"), "a").priorities).toEqual([]);
  });
  it("keeps blocks inside the day", () => {
    const late = scheduleItem(plan, "a", { start: 1430, duration: 60 });
    expect(late.items[0]).toMatchObject({ start: 1430, duration: 10 });
  });
});

describe("schedule layout", () => {
  const item = (taskId: string, start: number | null, duration: number) => ({
    taskId,
    start,
    duration,
  });

  it("puts overlapping blocks side by side and leaves the rest full width", () => {
    const blocks = layoutBlocks([
      item("c", 600, 30),
      item("a", 540, 60),
      item("b", 570, 60),
      item("later", 700, 30),
      item("unscheduled", null, 30),
    ]);
    expect(blocks.map((b) => [b.taskId, b.lane, b.lanes])).toEqual([
      ["a", 0, 2],
      ["b", 1, 2],
      ["c", 0, 2],
      ["later", 0, 1],
    ]);
  });
  it("widens the visible hours when needed", () => {
    expect(visibleHours([])).toEqual({ from: 8, to: 18 });
    expect(visibleHours([{ start: 390, duration: 30 }, { start: 1410, duration: 30 }])).toEqual({
      from: 6,
      to: 24,
    });
  });
});
