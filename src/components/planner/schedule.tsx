"use client";

import { useMinute } from "@/hooks/use-clock";
import { formatMinuteOfDay, toDateKey } from "@/lib/date";
import type { DayBlock } from "@/lib/analytics/metrics";
import { layoutBlocks, visibleHours } from "@/lib/planner/plan";
import { cn } from "@/lib/utils";
import type { PlanItem, Task } from "@/types";

const HOUR_PX = 52;

export function Schedule({
  date,
  items,
  tasks,
  focus,
}: {
  date: string;
  items: PlanItem[];
  tasks: Map<string, Task>;
  focus: DayBlock[];
}) {
  const now = useMinute();
  const blocks = layoutBlocks(items.filter((item) => tasks.has(item.taskId)));
  const { from, to } = visibleHours([
    ...blocks,
    ...focus.map((block) => ({ start: block.start, duration: block.end - block.start })),
  ]);
  const top = (minute: number) => ((minute - from * 60) / 60) * HOUR_PX;
  const clock = new Date(now);
  const nowMinute = clock.getHours() * 60 + clock.getMinutes();
  const showNow = toDateKey(now) === date && nowMinute >= from * 60 && nowMinute <= to * 60;

  return (
    <div className="relative" style={{ height: (to - from) * HOUR_PX + 12 }}>
      {Array.from({ length: to - from + 1 }, (_, i) => (
        <div key={i} className="absolute inset-x-0 flex items-start" style={{ top: i * HOUR_PX }}>
          <span className="w-16 -translate-y-1/2 text-xs text-muted-foreground first-of-type:mt-0">
            {formatMinuteOfDay(((from + i) % 24) * 60)}
          </span>
          <span className="flex-1 border-t" />
        </div>
      ))}
      {focus.map((block) => (
        <span
          key={block.start}
          title={`Focused from ${formatMinuteOfDay(Math.floor(block.start))}`}
          className="absolute left-16 w-1 rounded-full bg-focus"
          style={{ top: top(block.start), height: Math.max(3, top(block.end) - top(block.start)) }}
        />
      ))}
      <ul aria-label="Scheduled tasks" className="absolute inset-y-0 right-0 left-19">
        {blocks.map((block) => {
          const task = tasks.get(block.taskId);
          const height = (block.duration / 60) * HOUR_PX;
          return (
            <li
              key={block.taskId}
              className="absolute overflow-hidden rounded-md border border-focus/40 bg-focus-soft px-2 text-[0.8125rem] leading-5"
              style={{
                top: top(block.start) + 1,
                height: Math.max(18, height - 2),
                left: `${(block.lane / block.lanes) * 100}%`,
                width: `calc(${100 / block.lanes}% - 4px)`,
              }}
            >
              <span
                className={cn(
                  "block truncate font-medium",
                  task?.status === "completed" && "line-through opacity-70",
                )}
              >
                {task?.title}
              </span>
              {height >= 40 && (
                <span className="block truncate">
                  {formatMinuteOfDay(block.start)} to {formatMinuteOfDay(block.start + block.duration)}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {showNow && (
        <span
          aria-hidden
          className="absolute right-0 left-16 h-0.5 bg-foreground"
          style={{ top: top(nowMinute) }}
        />
      )}
    </div>
  );
}
