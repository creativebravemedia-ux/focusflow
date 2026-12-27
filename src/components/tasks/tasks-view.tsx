"use client";

import { ListChecks, Plus, Search, SearchX } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/shared/basics";
import { Picker } from "@/components/shared/picker";
import { Segmented } from "@/components/shared/segmented";
import { QuickAdd } from "@/components/tasks/quick-add";
import { TaskRow } from "@/components/tasks/task-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToday } from "@/hooks/use-clock";
import { useTasks } from "@/hooks/use-data";
import { DEFAULT_FILTERS, filterTasks, listCategories } from "@/lib/tasks/selectors";
import { useUiStore } from "@/stores/ui-store";

const STATUS = [
  { value: "pending", label: "Pending" },
  { value: "completed", label: "Completed" },
  { value: "all", label: "All" },
] as const;
const PRIORITY = [
  { value: "any", label: "Any priority" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
] as const;
const DUE = [
  { value: "any", label: "Any due date" },
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Due today" },
  { value: "week", label: "Next 7 days" },
  { value: "none", label: "No due date" },
] as const;
const SORT = [
  { value: "due", label: "Sort by due date" },
  { value: "priority", label: "Sort by priority" },
  { value: "newest", label: "Newest first" },
  { value: "title", label: "Title A to Z" },
] as const;

/** Prefixes keep a category called "any" apart from the "any" option. */
const categoryToValue = (category: string | null) => (category === null ? "any" : `is:${category}`);
const valueToCategory = (value: string) => (value === "any" ? null : value.slice(3));

export function TasksView() {
  const tasks = useTasks();
  const today = useToday();
  const { filters, setFilters, openNewTask } = useUiStore();
  const searchRef = useRef<HTMLInputElement>(null);
  const wantsSearch = useSearchParams().has("search");
  const loaded = tasks !== undefined;

  useEffect(() => {
    if (!wantsSearch || !loaded) return;
    searchRef.current?.focus();
    window.history.replaceState(null, "", "/tasks");
  }, [wantsSearch, loaded]);

  if (!tasks) return <PageSkeleton />;

  const visible = filterTasks(tasks, filters, today);
  const pending = tasks.filter((task) => task.status === "pending").length;
  const isFiltered =
    filters.search.trim() !== "" ||
    filters.priority !== "any" ||
    filters.category !== null ||
    filters.due !== "any";
  const clear = () => setFilters({ ...DEFAULT_FILTERS, status: filters.status, sort: filters.sort });

  return (
    <div className="space-y-6">
      <PageHeader title="My Tasks" description={`${pending} pending, ${tasks.length - pending} completed`}>
        <Button onClick={() => openNewTask()}>
          <Plus /> New task
        </Button>
      </PageHeader>

      <QuickAdd label="Add a task" />

      <div className="space-y-3 border-b pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            legend="Status"
            options={STATUS}
            value={filters.status}
            onChange={(status) => setFilters({ status })}
            className="max-sm:w-full"
          />
          <div className="relative min-w-52 flex-1">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              ref={searchRef}
              type="search"
              aria-label="Search tasks"
              placeholder="Search tasks"
              value={filters.search}
              onChange={(event) => setFilters({ search: event.target.value })}
              className="pl-8 pointer-coarse:h-10"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Picker
            label="Filter by priority"
            options={PRIORITY}
            value={filters.priority}
            onChange={(priority) => setFilters({ priority })}
          />
          <Picker
            label="Filter by category"
            options={[
              { value: "any", label: "Any category" },
              { value: "is:", label: "No category" },
              ...listCategories(tasks).map((name) => ({ value: `is:${name}`, label: name })),
            ]}
            value={categoryToValue(filters.category)}
            onChange={(value) => setFilters({ category: valueToCategory(value) })}
          />
          <Picker
            label="Filter by due date"
            options={DUE}
            value={filters.due}
            onChange={(due) => setFilters({ due })}
          />
          <Picker
            label="Sort tasks"
            options={SORT}
            value={filters.sort}
            onChange={(sort) => setFilters({ sort })}
          />
          {isFiltered && (
            <Button variant="ghost" onClick={clear}>
              Clear filters
            </Button>
          )}
        </div>
      </div>

      <p role="status" className="sr-only">
        {visible.length} tasks shown
      </p>
      {visible.length > 0 ? (
        <ul aria-label="Tasks" className="-mt-4 divide-y">
          {visible.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
        </ul>
      ) : isFiltered ? (
        <EmptyState
          icon={SearchX}
          title="No tasks match these filters"
          action={
            <Button variant="outline" onClick={clear}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <EmptyState
          icon={ListChecks}
          title={filters.status === "completed" ? "Nothing completed yet" : "No tasks to do"}
        >
          {filters.status === "completed"
            ? "Tasks you check off are kept here, and you can reopen them."
            : "Add one above. A title is enough; dates and details can come later."}
        </EmptyState>
      )}
    </div>
  );
}
