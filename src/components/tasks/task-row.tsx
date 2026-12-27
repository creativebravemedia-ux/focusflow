"use client";

import { CalendarMinus, CalendarPlus, Ellipsis, Flag, Pencil, Play, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePlan } from "@/hooks/use-data";
import { useToday } from "@/hooks/use-clock";
import { useTimerActions } from "@/hooks/use-timer-actions";
import { attempt } from "@/lib/attempt";
import { editPlan } from "@/lib/database/plans";
import { setTaskCompleted } from "@/lib/database/tasks";
import { relativeDay } from "@/lib/date";
import { addToPlan, isPlanned, removeFromPlan } from "@/lib/planner/plan";
import { isOverdue } from "@/lib/tasks/selectors";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import type { Priority, Task } from "@/types";

export function PriorityFlag({ priority }: { priority: Priority }) {
  const label = { low: "Low", medium: "Medium", high: "High" }[priority];
  return (
    <span className="inline-flex items-center gap-1">
      <Flag
        aria-hidden
        className={cn(
          "size-3.5",
          priority === "high" && "fill-current text-destructive",
          priority === "medium" && "fill-current text-warning",
        )}
      />
      {label}
      <span className="sr-only"> priority</span>
    </span>
  );
}

export function TaskCheckbox({ task }: { task: Task }) {
  const completed = task.status === "completed";
  return (
    <Checkbox
      checked={completed}
      aria-label={`${completed ? "Reopen" : "Complete"} ${task.title}`}
      className="size-[1.125rem] rounded-full"
      onCheckedChange={(checked) =>
        void attempt(() => setTaskCompleted(task.id, checked), "Could not update the task")
      }
    />
  );
}

export function TaskTitle({ task, className }: { task: Task; className?: string }) {
  const openTask = useUiStore((state) => state.openTask);
  return (
    <button
      type="button"
      onClick={() => openTask(task)}
      className={cn(
        "rounded-sm text-left font-medium outline-none [overflow-wrap:anywhere] hover:underline hover:decoration-border hover:underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50",
        task.status === "completed" && "font-normal text-muted-foreground line-through",
        className,
      )}
    >
      {task.title}
    </button>
  );
}

export function DueLabel({ task }: { task: Task }) {
  const today = useToday();
  if (!task.dueDate) return null;
  const overdue = isOverdue(task, today);
  return (
    <span className={cn("whitespace-nowrap", overdue && "font-medium text-destructive")}>
      {overdue && "Overdue: "}
      {relativeDay(task.dueDate, today)}
    </span>
  );
}

function TaskMenu({ task }: { task: Task }) {
  const today = useToday();
  const planned = isPlanned(usePlan(today) ?? null, task.id);
  const { openTask, askToDelete } = useUiStore();
  const togglePlan = () =>
    void attempt(
      () =>
        editPlan(today, (plan) =>
          planned ? removeFromPlan(plan, task.id) : addToPlan(plan, [task.id]),
        ),
      "Could not update today's plan",
    );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${task.title}`} />}
      >
        <Ellipsis />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onClick={() => openTask(task)}>
          <Pencil /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem onClick={togglePlan}>
          {planned ? <CalendarMinus /> : <CalendarPlus />}
          {planned ? "Remove from today's plan" : "Add to today's plan"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => askToDelete(task)}>
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TaskRow({ task }: { task: Task }) {
  const { focusOn } = useTimerActions();
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className="flex h-5 items-center">
        <TaskCheckbox task={task} />
      </span>
      <div className="min-w-0 flex-1">
        <TaskTitle task={task} />
        {task.description && (
          <p className="truncate text-muted-foreground">{task.description}</p>
        )}
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[0.8125rem] text-muted-foreground">
          <PriorityFlag priority={task.priority} />
          <DueLabel task={task} />
          {task.category && <span className="max-w-48 truncate">{task.category}</span>}
        </p>
      </div>
      <div className="flex items-center gap-0.5">
        {task.status === "pending" && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Focus on ${task.title}`}
            title="Start a focus session"
            onClick={() => void focusOn(task)}
          >
            <Play />
          </Button>
        )}
        <TaskMenu task={task} />
      </div>
    </li>
  );
}

/** One line per task, for side lists. */
export function CompactTaskRow({ task }: { task: Task }) {
  return (
    <li className="flex items-center gap-3 py-1.5">
      <TaskCheckbox task={task} />
      <TaskTitle task={task} className="line-clamp-1 min-w-0 flex-1 font-normal" />
      <span className="text-[0.8125rem] text-muted-foreground">
        <DueLabel task={task} />
      </span>
    </li>
  );
}
