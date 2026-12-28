"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface Datum {
  label: string;
  value: number;
}

/** Round tick steps: minutes get clock-friendly ones, counts get whole numbers. */
function ticksFor(max: number, unit: "minutes" | "count"): number[] {
  const steps =
    unit === "minutes" ? [15, 30, 60, 120, 240, 480, 960, 1920] : [1, 2, 5, 10, 20, 50, 100, 500];
  const step = steps.find((candidate) => max / candidate <= 4) ?? Math.ceil(max / 4);
  const count = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

export function StatBarChart({
  data,
  title,
  unit,
  format,
  color,
  goal,
}: {
  data: Datum[];
  title: string;
  unit: "minutes" | "count";
  format: (value: number) => string;
  color: string;
  goal?: { value: number; label: string };
}) {
  const ticks = ticksFor(Math.max(1, goal?.value ?? 0, ...data.map((d) => d.value)), unit);
  return (
    <figure>
      <div className="h-52" role="img" aria-label={`${title}. The values are in the table below.`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 16, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              minTickGap={12}
            />
            <YAxis
              width={60}
              ticks={ticks}
              domain={[0, ticks[ticks.length - 1]]}
              tickFormatter={format}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)" }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const datum = payload?.[0]?.payload as Datum | undefined;
                if (!active || !datum) return null;
                return (
                  <div className="rounded-md border bg-popover px-2.5 py-1.5 shadow-md">
                    <p className="text-muted-foreground">{datum.label}</p>
                    <p className="font-medium">{format(datum.value)}</p>
                  </div>
                );
              }}
            />
            <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            {goal && (
              <ReferenceLine
                y={goal.value}
                stroke="var(--muted-foreground)"
                strokeWidth={1.5}
                strokeDasharray="6 4"
                label={{
                  value: goal.label,
                  position: "insideBottomRight",
                  fill: "var(--muted-foreground)",
                  fontSize: 12,
                }}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-muted-foreground">
        <summary className="w-fit cursor-pointer rounded-sm">View as table</summary>
        <table className="mt-2 w-full max-w-xs text-left">
          <caption className="sr-only">{title}</caption>
          <tbody className="divide-y">
            {data.map((datum) => (
              <tr key={datum.label}>
                <th scope="row" className="py-1 font-normal">
                  {datum.label}
                </th>
                <td className="py-1 text-right text-foreground tabular-nums">{format(datum.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
