"use client";

import { ChevronLeft, ChevronRight, ListPlus, Plus, Star, X } from "lucide-react";
import { useState } from "react";
import { EmptyState, PageHeader, PageSkeleton, Section } from "@/components/shared/basics";
import { NumberField } from "@/components/shared/number-field";
import { Picker } from "@/components/shared/picker";
import { Schedule } from "@/components/planner/schedule";
import { QuickAdd } from "@/components/tasks/quick-add";
import { DueLabel, TaskCheckbox, TaskTitle } from "@/components/tasks/task-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToday } from "@/hooks/use-clock";
import { usePlan, useSessions, useTasks } from "@/hooks/use-data";
import { useSettings } from "@/hooks/use-settings";
import { attempt } from "@/lib/attempt";
import { blocksOnDay, countsAsFocus } from "@/lib/analytics/metrics";
import { editPlan } from "@/lib/database/plans";
import { addDays, formatDate, minutesToTimeInput, relativeDay, timeInputToMinutes } from "@/lib/date";
import { formatMinutes } from "@/lib/duration";
import {
  addToPlan,
  emptyPlan,
  isPlanned,
  removeFromPlan,
  scheduleItem,
  togglePriority,
} from "@/lib/planner/plan";
import { sortTasks } from "@/lib/tasks/selectors";
import { cn } from "@/lib/utils";
import { dailyPlanSchema, LIMITS } from "@/lib/validation/schemas";
import type { DailyPlan, PlanItem, Task } from "@/types";

const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240];
const SUGGESTION_LIMIT = 8;

function PlannedTask({
  item,
  task,
  plan,
  edit,
}: {
  item: PlanItem;
  task: Task;
  plan: DailyPlan;
  edit: (change: (plan: DailyPlan) => DailyPlan) => void;
}) {
  const isPriority = plan.priorities.includes(task.id);
  const full = plan.priorities.length >= LIMITS.priorities;
  const durations = [...new Set([...DURATIONS, item.duration])].sort((a, b) => a - b);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
      <TaskCheckbox task={task} />
      <TaskTitle task={task} className="min-w-32 flex-1" />
      <div className="flex items-center gap-1.5">
        <Input
          type="time"
          aria-label={`Start time for ${task.title}`}
          value={item.start === null ? "" : minutesToTimeInput(item.start)}
          onChange={(event) => {
            const start = timeInputToMinutes(event.target.value);
            edit((current) => scheduleItem(current, task.id, { start }));
          }}
          className="w-30 pointer-coarse:h-10"
        />
        <Picker
          label={`Time needed for ${task.title}`}
          options={durations.map((m) => ({ value: String(m), label: formatMinutes(m) }))}
          value={String(item.duration)}
          onChange={(value) =>
            edit((current) => scheduleItem(current, task.id, { duration: Number(value) }))
          }
          className="w-24"
        />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-pressed={isPriority}
          disabled={!isPriority && full}
          aria-label={`Top priority: ${task.title}`}
          title={full && !isPriority ? "You already have three top priorities" : "Top priority"}
          onClick={() => edit((current) => togglePriority(current, task.id))}
        >
          <Star className={cn(isPriority && "fill-warning text-warning")} />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove ${task.title} from this day`}
          onClick={() => edit((current) => removeFromPlan(current, task.id))}
        >
          <X />
        </Button>
      </div>
    </li>
  );
}

export function PlannerView() {
  const settings = useSettings();
  const today = useToday();
  // An offset, so "today" stays today when midnight passes.
  const [offset, setOffset] = useState(0);
  const date = addDays(today, offset);
  const tasks = useTasks();
  const sessions = useSessions();
  const stored = usePlan(date);
  const previous = usePlan(addDays(date, -1));
  if (!tasks || !sessions || stored === undefined || previous === undefined) return <PageSkeleton />;

  const plan = stored ?? emptyPlan(date, 0);
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const edit = (change: (plan: DailyPlan) => DailyPlan) =>
    void attempt(() => editPlan(date, change), "Could not update the plan");

  const priorities = plan.priorities.flatMap((id) => byId.get(id) ?? []);
  const unplanned = sortTasks(
    tasks.filter((task) => task.status === "pending" && !isPlanned(plan, task.id)),
    "due",
  );
  const leftover = (previous?.items ?? [])
    .map((item) => item.taskId)
    .filter((id) => byId.get(id)?.status === "pending" && !isPlanned(plan, id));
  const planned = plan.items.reduce((sum, item) => sum + item.duration, 0);

  return (
    <div className="space-y-8">
      <PageHeader
        title={relativeDay(date, today)}
        description={formatDate(date, { weekday: "long", month: "long", day: "numeric" })}
      >
        {offset !== 0 && (
          <Button variant="outline" onClick={() => setOffset(0)}>
            Back to today
          </Button>
        )}
        <Button variant="outline" size="icon" aria-label="Previous day" onClick={() => setOffset(offset - 1)}>
          <ChevronLeft />
        </Button>
        <Button variant="outline" size="icon" aria-label="Next day" onClick={() => setOffset(offset + 1)}>
          <ChevronRight />
        </Button>
      </PageHeader>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-8">
          <Section title="Top priorities" aside={`${priorities.length} of ${LIMITS.priorities}`}>
            {priorities.length === 0 ? (
              <p className="text-muted-foreground">
                Star up to three planned tasks that would make this a good day.
              </p>
            ) : (
              <ol className="space-y-1.5">
                {priorities.map((task, i) => (
                  <li key={task.id} className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5">
                    <span aria-hidden className="w-3 font-semibold text-muted-foreground">
                      {i + 1}
                    </span>
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate font-medium",
                        task.status === "completed" && "text-muted-foreground line-through",
                      )}
                    >
                      {task.title}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Section>

          <Section
            title="Planned tasks"
            aside={plan.items.length > 0 && `${formatMinutes(planned)} planned`}
          >
            <QuickAdd
              label="Add a new task to this day"
              onCreated={(task) => editPlan(date, (current) => addToPlan(current, [task.id]))}
            />
            {leftover.length > 0 && (
              <Button
                variant="outline"
                className="mt-3"
                onClick={() => edit((current) => addToPlan(current, leftover))}
              >
                <ListPlus /> Bring over {leftover.length} unfinished from the day before
              </Button>
            )}
            {plan.items.length > 0 ? (
              <ul aria-label="Planned tasks" className="mt-2 divide-y">
                {plan.items.map((item) => {
                  const task = byId.get(item.taskId);
                  return (
                    task && (
                      <PlannedTask key={task.id} item={item} task={task} plan={plan} edit={edit} />
                    )
                  );
                })}
              </ul>
            ) : (
              <EmptyState icon={ListPlus} title="Nothing planned" className="mt-3">
                Choose a few tasks for the day. Set a start time to place one on the schedule.
              </EmptyState>
            )}
          </Section>

          {unplanned.length > 0 && (
            <Section title="Choose from your tasks" aside={unplanned.length}>
              <ul className="divide-y">
                {unplanned.slice(0, SUGGESTION_LIMIT).map((task) => (
                  <li key={task.id} className="flex items-center gap-3 py-1.5">
                    <TaskTitle task={task} className="line-clamp-1 min-w-0 flex-1 font-normal" />
                    <span className="text-[0.8125rem] text-muted-foreground">
                      <DueLabel task={task} />
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Plan ${task.title}`}
                      onClick={() => edit((current) => addToPlan(current, [task.id]))}
                    >
                      <Plus />
                    </Button>
                  </li>
                ))}
              </ul>
              {unplanned.length > SUGGESTION_LIMIT && (
                <p className="mt-2 text-muted-foreground">
                  Showing the {SUGGESTION_LIMIT} most urgent. Add any other from My Tasks.
                </p>
              )}
            </Section>
          )}
        </div>

        <div className="space-y-8">
          <Section title="Focus goal">
            <NumberField
              key={date}
              label="Minutes for this day"
              value={plan.focusGoalMinutes ?? settings.dailyGoalMinutes}
              schema={dailyPlanSchema.shape.focusGoalMinutes.unwrap()}
              onSave={(focusGoalMinutes) =>
                edit((current) => ({ ...current, focusGoalMinutes }))
              }
            />
          </Section>
          <Section title="Schedule">
            <Schedule
              date={date}
              items={plan.items}
              tasks={byId}
              focus={blocksOnDay(
                sessions.filter(countsAsFocus).flatMap((session) => session.segments),
                date,
              )}
            />
          </Section>
        </div>
      </div>
    </div>
  );
}
