"use client";

import { ChartNoAxesColumn } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatBarChart } from "@/components/analytics/bar-chart";
import { EmptyState, Meter, PageHeader, PageSkeleton, Section } from "@/components/shared/basics";
import { Segmented } from "@/components/shared/segmented";
import { buttonVariants } from "@/components/ui/button";
import { useToday } from "@/hooks/use-clock";
import { usePlan, useSessions, useTasks } from "@/hooks/use-data";
import { useSettings } from "@/hooks/use-settings";
import {
  consistency,
  dailySeries,
  firstActiveDay,
  indexDays,
  progress,
  weeklySeries,
  type DayIndex,
} from "@/lib/analytics/metrics";
import { addDays, daysBetween, formatDate, startOfWeek, type WeekStart } from "@/lib/date";
import { formatDuration, formatMinutes, MINUTE_MS } from "@/lib/duration";
import { cn } from "@/lib/utils";

const RANGES = [
  { value: "7", label: "7 days" },
  { value: "14", label: "14 days" },
  { value: "30", label: "30 days" },
] as const;
const WEEKS = 8;
const HEATMAP_WEEKS = 12;
const LEVELS = ["bg-level-0", "bg-level-1", "bg-level-2", "bg-level-3", "bg-level-4"];

const toMinutes = (ms: number) => Math.floor(ms / MINUTE_MS);
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function Heatmap({
  index,
  today,
  goalMs,
  weekStart,
}: {
  index: DayIndex;
  today: string;
  goalMs: number;
  weekStart: WeekStart;
}) {
  const first = addDays(startOfWeek(today, weekStart), -7 * (HEATMAP_WEEKS - 1));
  const days = dailySeries(index, today, daysBetween(first, today) + 1);
  const level = (ms: number) =>
    ms === 0 ? 0 : Math.max(1, Math.min(4, Math.ceil(progress(ms, goalMs) * 4)));
  const active = days.filter((day) => day.focusMs > 0).length;
  return (
    <div>
      <div
        role="img"
        aria-label={`Focus on ${active} of the last ${days.length} days`}
        className="grid w-fit grid-flow-col grid-rows-7 gap-1"
      >
        {days.map((day) => (
          <span
            key={day.date}
            title={`${formatDate(day.date)}: ${formatDuration(day.focusMs)}`}
            className={cn("size-4 rounded-[3px]", LEVELS[level(day.focusMs)])}
          />
        ))}
      </div>
      <div aria-hidden className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
        <span className="mr-1">None</span>
        {LEVELS.map((className) => (
          <span key={className} className={cn("size-3 rounded-[3px]", className)} />
        ))}
        <span className="ml-1">Daily goal met</span>
      </div>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tracking-tight">{value}</dd>
      <dd className="mt-0.5 text-[0.8125rem] text-muted-foreground">{note}</dd>
    </div>
  );
}

function Goal({ label, value, goal }: { label: string; value: number; goal: number }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between gap-3">
        <span>{label}</span>
        <span className="text-muted-foreground">
          {formatDuration(value)} of {formatMinutes(goal)}
        </span>
      </div>
      <Meter value={progress(value, goal * MINUTE_MS)} label={label} />
    </div>
  );
}

export function AnalyticsView() {
  const settings = useSettings();
  const today = useToday();
  const tasks = useTasks();
  const sessions = useSessions();
  const plan = usePlan(today);
  const [range, setRange] = useState<(typeof RANGES)[number]["value"]>("14");
  if (!tasks || !sessions || plan === undefined) return <PageSkeleton />;

  const firstDay = firstActiveDay(sessions, tasks);
  if (!firstDay) {
    return (
      <div className="space-y-8">
        <PageHeader title="Analytics" />
        <EmptyState
          icon={ChartNoAxesColumn}
          title="No data to show yet"
          action={
            <Link href="/focus" className={buttonVariants()}>
              Start a focus session
            </Link>
          }
        >
          Finish a focus session or complete a task, and your trends will build up here.
        </EmptyState>
      </div>
    );
  }

  const index = indexDays(sessions, tasks);
  const days = dailySeries(index, today, Number(range));
  const weeks = weeklySeries(index, today, WEEKS, settings.weekStart);
  const [lastWeek, thisWeek] = weeks.slice(-2);
  const todayStats = days[days.length - 1];
  const habits = consistency(sessions, today);
  const hasHistory = firstDay < thisWeek.date;
  const dayLabel = (date: string) =>
    range === "7" ? formatDate(date, { weekday: "short", day: "numeric" }) : formatDate(date);

  return (
    <div className="space-y-10">
      <PageHeader title="Analytics" description="Worked out on this device from what you recorded." />

      <section aria-label="This week">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-6 rounded-xl border bg-card p-5 lg:grid-cols-4">
          <Stat
            label="Focus this week"
            value={formatDuration(thisWeek.focusMs)}
            note={hasHistory ? `${formatDuration(lastWeek.focusMs)} last week` : "Your first week"}
          />
          <Stat
            label="Sessions completed"
            value={String(thisWeek.sessions)}
            note={hasHistory ? `${lastWeek.sessions} last week` : "This week"}
          />
          <Stat
            label="Tasks completed"
            value={String(thisWeek.tasks)}
            note={hasHistory ? `${lastWeek.tasks} last week` : "This week"}
          />
          <Stat
            label="Current streak"
            value={plural(habits.currentStreak, "day")}
            note={`Longest: ${plural(habits.longestStreak, "day")}`}
          />
        </dl>
      </section>

      <Section title="Goals">
        <div className="grid gap-6 sm:grid-cols-2">
          <Goal
            label="Today"
            value={todayStats.focusMs}
            goal={plan?.focusGoalMinutes ?? settings.dailyGoalMinutes}
          />
          <Goal label="This week" value={thisWeek.focusMs} goal={settings.weeklyGoalMinutes} />
        </div>
      </Section>

      <div className="space-y-6">
        <Segmented legend="Date range" options={RANGES} value={range} onChange={setRange} />
        <div className="grid gap-10 lg:grid-cols-2">
          <Section title="Daily focus time">
            <StatBarChart
              title="Daily focus time"
              data={days.map((d) => ({ label: dayLabel(d.date), value: toMinutes(d.focusMs) }))}
              unit="minutes"
              format={formatMinutes}
              color="var(--focus)"
              goal={{
                value: settings.dailyGoalMinutes,
                label: `Goal ${formatMinutes(settings.dailyGoalMinutes)}`,
              }}
            />
          </Section>
          <Section title="Tasks completed">
            <StatBarChart
              title="Tasks completed per day"
              data={days.map((d) => ({ label: dayLabel(d.date), value: d.tasks }))}
              unit="count"
              format={String}
              color="var(--done)"
            />
          </Section>
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-2">
        <Section title="Weekly focus trend">
          {hasHistory ? (
            <StatBarChart
              title="Focus time per week"
              data={weeks.map((w) => ({ label: formatDate(w.date), value: toMinutes(w.focusMs) }))}
              unit="minutes"
              format={formatMinutes}
              color="var(--focus)"
              goal={{
                value: settings.weeklyGoalMinutes,
                label: `Goal ${formatMinutes(settings.weeklyGoalMinutes)}`,
              }}
            />
          ) : (
            <p className="text-muted-foreground">
              The trend appears once you have more than one week of activity.
            </p>
          )}
        </Section>
        <Section title="Consistency">
          <p className="mb-4 text-muted-foreground">
            {habits.windowDays === 0
              ? "Finish a focus session to start filling this in."
              : `You focused on ${habits.activeDays} of the last ${plural(habits.windowDays, "day")}.`}
          </p>
          <Heatmap
            index={index}
            today={today}
            goalMs={settings.dailyGoalMinutes * MINUTE_MS}
            weekStart={settings.weekStart}
          />
        </Section>
      </div>
    </div>
  );
}
