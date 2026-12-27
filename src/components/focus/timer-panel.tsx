"use client";

import { Check, Minus, Pause, Play, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Picker } from "@/components/shared/picker";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import { useSeconds } from "@/hooks/use-clock";
import { useSettings } from "@/hooks/use-settings";
import { useTimerActions } from "@/hooks/use-timer-actions";
import { attempt } from "@/lib/attempt";
import { updateSettings } from "@/lib/database/settings";
import { assignActiveTimerTask } from "@/lib/database/timer";
import { formatTime } from "@/lib/date";
import { formatClock, formatMinutes } from "@/lib/duration";
import { sortTasks } from "@/lib/tasks/selectors";
import { KIND_LABEL } from "@/lib/timer/announce";
import { dueAt, elapsedMs, isRunning, plannedMsFor, remainingMs } from "@/lib/timer/engine";
import { cn } from "@/lib/utils";
import { LIMITS } from "@/lib/validation/schemas";
import { useUiStore } from "@/stores/ui-store";
import type { ActiveTimer, SessionKind, Task } from "@/types";

const TICKS = 60;
const KIND_OPTIONS = (["focus", "short-break", "long-break"] as const).map((value) => ({
  value,
  label: KIND_LABEL[value],
}));
const MINUTES_KEY = {
  focus: "focusMinutes",
  "short-break": "shortBreakMinutes",
  "long-break": "longBreakMinutes",
} as const;

/** Sixty ticks, like a kitchen timer. They go out one by one. */
function TickRing({ remaining }: { remaining: number }) {
  const lit = Math.ceil(remaining * TICKS);
  return (
    <svg viewBox="0 0 200 200" aria-hidden className="absolute inset-0 size-full">
      {Array.from({ length: TICKS }, (_, i) => (
        <line
          key={i}
          x1="100"
          x2="100"
          y1="6"
          y2={i % 5 === 0 ? 20 : 16}
          transform={`rotate(${(i * 360) / TICKS} 100 100)`}
          strokeWidth="2"
          strokeLinecap="round"
          className={cn(
            "transition-[stroke] duration-500",
            i >= TICKS - lit ? "stroke-focus" : "stroke-border",
          )}
        />
      ))}
    </svg>
  );
}

function LengthStepper({ kind }: { kind: SessionKind }) {
  const settings = useSettings();
  const key = MINUTES_KEY[kind];
  const minutes = settings[key];
  const { min, max } = kind === "focus" ? LIMITS.focusMinutes : LIMITS.breakMinutes;
  const change = (next: number) =>
    void attempt(
      () => updateSettings({ [key]: Math.max(min, Math.min(max, next)) }),
      "Could not change the length",
    );
  return (
    <div className="flex items-center gap-1 text-muted-foreground">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="5 minutes shorter"
        disabled={minutes <= min}
        onClick={() => change(Math.ceil(minutes / 5) * 5 - 5)}
      >
        <Minus />
      </Button>
      <span className="min-w-14 text-center">{formatMinutes(minutes)}</span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="5 minutes longer"
        disabled={minutes >= max}
        onClick={() => change(Math.floor(minutes / 5) * 5 + 5)}
      >
        <Plus />
      </Button>
    </div>
  );
}

function TaskPicker({ tasks, timer }: { tasks: Task[]; timer: ActiveTimer | null }) {
  const { nextTaskId, setNext } = useUiStore();
  const taskId = timer ? timer.taskId : nextTaskId;
  const available = sortTasks(
    tasks.filter((task) => task.status === "pending" || task.id === taskId),
    "due",
  );
  const selected = available.some((task) => task.id === taskId) ? `id:${taskId}` : "none";
  return (
    <Picker
      label="Task for this session"
      className="w-full"
      options={[
        { value: "none", label: "No task" },
        ...available.map((task) => ({ value: `id:${task.id}`, label: task.title })),
      ]}
      value={selected}
      onChange={(value) => {
        const next = value === "none" ? null : value.slice(3);
        setNext({ nextTaskId: next });
        if (timer) void attempt(() => assignActiveTimerTask(next), "Could not switch the task");
      }}
    />
  );
}

export function TimerPanel({
  timer,
  tasks,
  suggestedKind,
}: {
  timer: ActiveTimer | null;
  tasks: Task[];
  suggestedKind: SessionKind;
}) {
  const settings = useSettings();
  const actions = useTimerActions();
  const { nextKind, nextTaskId, setNext } = useUiStore();
  const [confirmReset, setConfirmReset] = useState(false);
  const running = timer ? isRunning(timer) : false;
  const now = useSeconds(running);

  const kind = timer?.kind ?? nextKind ?? suggestedKind;
  const planned = timer?.plannedMs ?? plannedMsFor(kind, settings);
  const remaining = timer ? remainingMs(timer, now) : planned;
  const due = timer && dueAt(timer);
  // The chosen task may have been completed or deleted since.
  const startTask = tasks.find((task) => task.id === nextTaskId && task.status === "pending");

  return (
    <section aria-label="Timer" className="flex flex-col items-center gap-6">
      <Segmented
        legend="Session type"
        options={KIND_OPTIONS}
        value={kind}
        onChange={(value) => setNext({ nextKind: value })}
        disabled={timer !== null}
        className="w-full max-w-sm"
      />

      <div className="relative flex aspect-square w-full max-w-76 flex-col items-center justify-center">
        <TickRing remaining={remaining / planned} />
        <p
          role="timer"
          aria-label={`${KIND_LABEL[kind]} time remaining`}
          className={cn(
            "font-semibold tracking-tight tabular-nums",
            remaining >= 3_600_000 ? "text-5xl" : "text-6xl",
          )}
        >
          {formatClock(remaining)}
        </p>
        <div className="mt-1 flex h-9 items-center text-muted-foreground">
          {!timer && <LengthStepper kind={kind} />}
          {timer && (due ? `Ends at ${formatTime(due)}` : "Paused")}
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {!timer && (
          <Button size="lg" onClick={() => void actions.start(kind, startTask?.id ?? null)}>
            <Play /> Start {KIND_LABEL[kind].toLowerCase()}
          </Button>
        )}
        {timer && (
          <>
            <Button size="lg" onClick={() => void (running ? actions.pause() : actions.resume())}>
              {running ? <Pause /> : <Play />} {running ? "Pause" : "Resume"}
            </Button>
            <Button size="lg" variant="outline" onClick={() => void actions.stop("interrupted")}>
              <Check /> End early
            </Button>
            <Button
              size="lg"
              variant="ghost"
              onClick={() => {
                // Only ask when there is something to lose.
                if (kind === "focus" && elapsedMs(timer, Date.now()) >= 60_000) setConfirmReset(true);
                else void actions.stop("abandoned");
              }}
            >
              <RotateCcw /> Reset
            </Button>
          </>
        )}
      </div>

      {kind === "focus" && (
        <div className="w-full max-w-sm">
          <p aria-hidden className="mb-1.5 text-muted-foreground">
            Working on
          </p>
          <TaskPicker tasks={tasks} timer={timer} />
        </div>
      )}

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Discard this session?"
        description="Its time will not count toward your goals. To keep the time, choose End early instead."
        confirmLabel="Discard session"
        onConfirm={() => {
          setConfirmReset(false);
          void actions.stop("abandoned");
        }}
      />
    </section>
  );
}
