"use client";

import { Meter, PageHeader, PageSkeleton, Section } from "@/components/shared/basics";
import { SessionHistory } from "@/components/focus/session-history";
import { TimerPanel } from "@/components/focus/timer-panel";
import { useToday } from "@/hooks/use-clock";
import { useActiveTimer, usePlan, useSessions, useTasks } from "@/hooks/use-data";
import { useSettings } from "@/hooks/use-settings";
import { focusMsByDay, isCompletedFocus, progress } from "@/lib/analytics/metrics";
import { toDateKey } from "@/lib/date";
import { formatDuration, formatMinutes, MINUTE_MS } from "@/lib/duration";
import { focusRunLength, suggestNextKind } from "@/lib/timer/engine";

export function FocusView() {
  const settings = useSettings();
  const today = useToday();
  const timer = useActiveTimer();
  const tasks = useTasks();
  const sessions = useSessions();
  const plan = usePlan(today);
  if (timer === undefined || !tasks || !sessions || plan === undefined) return <PageSkeleton />;

  const todays = sessions.filter((session) => toDateKey(session.endedAt) === today);
  const focused = focusMsByDay(sessions).get(today) ?? 0;
  const goal = plan?.focusGoalMinutes ?? settings.dailyGoalMinutes;
  const untilLong =
    settings.longBreakEvery - (focusRunLength(todays) % settings.longBreakEvery);

  return (
    <div className="space-y-8">
      <PageHeader title="Focus" />
      <div className="grid gap-12 lg:grid-cols-2">
        <TimerPanel
          timer={timer}
          tasks={tasks}
          suggestedKind={suggestNextKind(todays, settings.longBreakEvery)}
        />
        <div className="space-y-8">
          <Section title="Today">
            <Meter value={progress(focused, goal * MINUTE_MS)} label="Daily focus goal" />
            <p className="mt-2 text-muted-foreground">
              {formatDuration(focused)} of {formatMinutes(goal)}, with{" "}
              {todays.filter(isCompletedFocus).length} sessions completed. Long break after {untilLong}{" "}
              more.
            </p>
          </Section>
          <SessionHistory sessions={sessions} today={today} />
        </div>
      </div>
    </div>
  );
}
