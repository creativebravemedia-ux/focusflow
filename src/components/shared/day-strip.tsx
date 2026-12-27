"use client";

import { useMinute } from "@/hooks/use-clock";
import { formatMinuteOfDay } from "@/lib/date";
import type { DayBlock } from "@/lib/analytics/metrics";
import { visibleHours } from "@/lib/planner/plan";
import { cn } from "@/lib/utils";

/** The day as a line: planned blocks outlined, real focus time filled in. */
export function DayStrip({ focus, planned }: { focus: DayBlock[]; planned: DayBlock[] }) {
  const now = new Date(useMinute());
  const nowMinute = now.getHours() * 60 + now.getMinutes();
  const { from, to } = visibleHours(
    [...focus, ...planned, { start: nowMinute, end: nowMinute + 1 }].map(({ start, end }) => ({
      start,
      duration: end - start,
    })),
  );
  const span = (to - from) * 60;
  const left = (minute: number) => `${((minute - from * 60) / span) * 100}%`;
  const hours = Array.from({ length: Math.floor((to - from) / 2) + 1 }, (_, i) => from + i * 2);

  const place = (block: DayBlock) => ({
    left: left(block.start),
    width: `${((block.end - block.start) / span) * 100}%`,
  });
  const times = (block: DayBlock) =>
    `${formatMinuteOfDay(Math.floor(block.start))} to ${formatMinuteOfDay(Math.floor(block.end))}`;

  return (
    <div
      role="img"
      aria-label={`Today so far: ${focus.length} stretches of focus, ${planned.length} planned blocks.`}
    >
      <div className="relative h-10 overflow-hidden rounded-md bg-muted">
        {hours.slice(1, -1).map((hour) => (
          <span
            key={hour}
            className="absolute inset-y-0 w-px bg-border"
            style={{ left: left(hour * 60) }}
          />
        ))}
        {planned.map((block) => (
          <span
            key={`planned-${block.start}-${block.end}`}
            title={`Planned ${times(block)}`}
            className="absolute inset-y-1 rounded border border-focus/60 bg-focus-soft/60"
            style={place(block)}
          />
        ))}
        {focus.map((block) => (
          <span
            key={`focus-${block.start}`}
            title={`Focused ${times(block)}`}
            className="absolute inset-y-2 min-w-1 rounded-sm bg-focus"
            style={place(block)}
          />
        ))}
        <span className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: left(nowMinute) }} />
      </div>
      <div aria-hidden className="relative mt-1.5 h-4 text-xs text-muted-foreground">
        {hours.map((hour, i) => (
          <span
            key={hour}
            className={cn(
              "absolute whitespace-nowrap",
              i > 0 && (i === hours.length - 1 ? "-translate-x-full" : "-translate-x-1/2"),
              i % 2 === 1 && "max-sm:hidden",
            )}
            style={{ left: left(hour * 60) }}
          >
            {formatMinuteOfDay((hour % 24) * 60)}
          </span>
        ))}
      </div>
    </div>
  );
}
