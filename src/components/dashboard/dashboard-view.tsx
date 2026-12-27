"use client";

import { CircleCheck, Play, Plus } from "lucide-react";
import Link from "next/link";
import {
  EmptyState,
  Meter,
  PageHeader,
  PageSkeleton,
  Section,
} from "@/components/shared/basics";
import { DayStrip } from "@/components/shared/day-strip";
import { Welcome } from "@/components/dashboard/welcome";
import { QuickAdd } from "@/components/tasks/quick-add";
import { CompactTaskRow, TaskRow } from "@/components/tasks/task-row";
import { Button, buttonVariants } from "@/components/ui/button";
import { useMinute, useToday } from "@/hooks/use-clock";
import { useActiveTimer, usePlan, useSessions, useTasks } from "@/hooks/use-data";
import { useSettings } from "@/hooks/use-settings";
import {
  blocksOnDay,
  countsAsFocus,
  dailySeries,
  indexDays,
  progress,
  weeklySeries,
} from "@/lib/analytics/metrics";
import { formatDate } from "@/lib/date";
import { formatDuration, formatMinutes, MINUTE_MS } from "@/lib/duration";
import { pauseTimer } from "@/lib/timer/engine";
import { highPriorityTasks, todayOverview, upcomingTasks } from "@/lib/tasks/selectors";
import { useUiStore } from "@/stores/ui-store";
import type { Task } from "@/types";

const SIDE_LIMIT = 5;

function greeting(hour: number): string {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function SideList({ title, tasks, empty }: { title: string; tasks: Task[]; empty: string }) {
  return (
    <Section title={title} aside={tasks.length > 0 ? tasks.length : undefined}>
      {tasks.length === 0 ? (
        <p className="text-muted-foreground">{empty}</p>
      ) : (
        <ul>
          {tasks.slice(0, SIDE_LIMIT).map((task) => (
            <CompactTaskRow key={task.id} task={task} />
          ))}
        </ul>
      )}
      {tasks.length > SIDE_LIMIT && (
        <Link href="/tasks" className="mt-1 inline-block text-primary hover:underline">
          See all in My Tasks
        </Link>
      )}
    </Section>
  );
}

export function DashboardView() {
  const settings = useSettings();
  const today = useToday();
  const minute = useMinute();
  const tasks = useTasks();
  const sessions = useSessions();
  const plan = usePlan(today);
  const timer = useActiveTimer();
  const openNewTask = useUiStore((state) => state.openNewTask);

  if (!tasks || !sessions || plan === undefined || timer === undefined) return <PageSkeleton />;

  const header = (
    <PageHeader
      title={`${greeting(new Date(minute).getHours())}${settings.name ? `, ${settings.name}` : ""}`}
      description={formatDate(today, { weekday: "long", month: "long", day: "numeric" })}
    >
      <Button onClick={() => openNewTask()}>
        <Plus /> New task
      </Button>
    </PageHeader>
  );

  if (tasks.length === 0 && sessions.length === 0 && !timer) {
    return (
      <div className="space-y-8">
        {header}
        <Welcome today={today} name={settings.name} />
      </div>
    );
  }

  const index = indexDays(sessions, tasks);
  const [day] = dailySeries(index, today, 1);
  const [week] = weeklySeries(index, today, 1, settings.weekStart);
  const overview = todayOverview(tasks, plan, today);
  const goalMinutes = plan?.focusGoalMinutes ?? settings.dailyGoalMinutes;

  const live = timer?.kind === "focus" ? pauseTimer(timer, minute).segments : [];
  const focusBlocks = blocksOnDay(
    [...sessions.filter(countsAsFocus).flatMap((session) => session.segments), ...live],
    today,
  );
  const plannedBlocks = (plan?.items ?? []).flatMap((item) =>
    item.start === null ? [] : [{ start: item.start, end: item.start + item.duration }],
  );

  return (
    <div className="space-y-10">
      {header}

      <section aria-label="Focus today" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <p>
            <span className="text-3xl font-semibold tracking-tight">{formatDuration(day.focusMs)}</span>{" "}
            <span className="text-muted-foreground">
              focused of your {formatMinutes(goalMinutes)} goal
            </span>
          </p>
          <Link href="/focus" className={buttonVariants({ variant: "outline" })}>
            <Play /> {timer ? "Open timer" : "Start focusing"}
          </Link>
        </div>
        <DayStrip focus={focusBlocks} planned={plannedBlocks} />
      </section>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <Section
          title="Today"
          aside={overview.total > 0 && `${overview.done} of ${overview.total} done`}
        >
          {overview.total > 0 && (
            <div className="mb-4">
              <Meter value={progress(overview.done, overview.total)} label="Tasks done today" />
            </div>
          )}
          <QuickAdd label="Add a task for today" defaults={{ dueDate: today }} />
          {overview.tasks.length > 0 ? (
            <ul aria-label="Today's tasks" className="mt-2 divide-y">
              {overview.tasks.map((task) => (
                <TaskRow key={task.id} task={task} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={CircleCheck} title="Nothing due today" className="mt-4">
              Add something above, or choose tasks in the{" "}
              <Link href="/planner" className="text-primary underline underline-offset-4">
                planner
              </Link>
              .
            </EmptyState>
          )}
        </Section>

        <div className="space-y-8">
          <Section title="Focus summary">
            <dl className="space-y-2">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Sessions today</dt>
                <dd className="font-medium">{day.sessions}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">This week</dt>
                <dd className="font-medium">
                  {formatDuration(week.focusMs)} of {formatMinutes(settings.weeklyGoalMinutes)}
                </dd>
              </div>
            </dl>
            <div className="mt-3">
              <Meter
                value={progress(week.focusMs, settings.weeklyGoalMinutes * MINUTE_MS)}
                label="Weekly focus goal"
              />
            </div>
          </Section>
          <SideList
            title="High priority"
            tasks={highPriorityTasks(tasks)}
            empty="No high-priority tasks waiting."
          />
          <SideList title="Upcoming" tasks={upcomingTasks(tasks, today)} empty="Nothing scheduled ahead." />
        </div>
      </div>
    </div>
  );
}
