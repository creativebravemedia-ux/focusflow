import type { DailyPlan, PlanItem } from "@/types";
import { LIMITS } from "@/lib/validation/schemas";

export const DEFAULT_BLOCK_MINUTES = 30;
const DAY_MINUTES = 1440;

export function emptyPlan(date: string, now: number): DailyPlan {
  return { date, items: [], priorities: [], focusGoalMinutes: null, createdAt: now, updatedAt: now };
}

export const isPlanned = (plan: DailyPlan | null, taskId: string) =>
  plan?.items.some((item) => item.taskId === taskId) ?? false;

export function addToPlan(plan: DailyPlan, taskIds: readonly string[]): DailyPlan {
  const fresh = [...new Set(taskIds)].filter((id) => !isPlanned(plan, id));
  return {
    ...plan,
    items: [
      ...plan.items,
      ...fresh.map((taskId) => ({ taskId, start: null, duration: DEFAULT_BLOCK_MINUTES })),
    ],
  };
}

export function removeFromPlan(plan: DailyPlan, taskId: string): DailyPlan {
  return {
    ...plan,
    items: plan.items.filter((item) => item.taskId !== taskId),
    priorities: plan.priorities.filter((id) => id !== taskId),
  };
}

/** Adds or removes a top priority. Adding beyond the limit leaves the plan alone. */
export function togglePriority(plan: DailyPlan, taskId: string): DailyPlan {
  if (plan.priorities.includes(taskId)) {
    return { ...plan, priorities: plan.priorities.filter((id) => id !== taskId) };
  }
  if (plan.priorities.length >= LIMITS.priorities || !isPlanned(plan, taskId)) return plan;
  return { ...plan, priorities: [...plan.priorities, taskId] };
}

export function scheduleItem(
  plan: DailyPlan,
  taskId: string,
  change: Partial<Pick<PlanItem, "start" | "duration">>,
): DailyPlan {
  return {
    ...plan,
    items: plan.items.map((item) => {
      if (item.taskId !== taskId) return item;
      const next = { ...item, ...change };
      // A block cannot run past midnight.
      const room = next.start === null ? DAY_MINUTES : DAY_MINUTES - next.start;
      return { ...next, duration: Math.max(5, Math.min(next.duration, room)) };
    }),
  };
}

export interface PlacedBlock {
  taskId: string;
  start: number;
  duration: number;
  lane: number;
  lanes: number;
}

/** Places scheduled items side by side wherever they overlap. */
export function layoutBlocks(items: readonly PlanItem[]): PlacedBlock[] {
  const blocks = items
    .flatMap(({ taskId, start, duration }) =>
      start === null ? [] : [{ taskId, start, duration, lane: 0, lanes: 1 }],
    )
    .sort((a, b) => a.start - b.start || b.duration - a.duration);

  let cluster: PlacedBlock[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;
  const closeCluster = () => {
    for (const block of cluster) block.lanes = laneEnds.length;
    cluster = [];
    laneEnds = [];
  };

  for (const block of blocks) {
    if (block.start >= clusterEnd) closeCluster();
    const free = laneEnds.findIndex((end) => end <= block.start);
    block.lane = free === -1 ? laneEnds.length : free;
    laneEnds[block.lane] = block.start + block.duration;
    clusterEnd = Math.max(...laneEnds);
    cluster.push(block);
  }
  closeCluster();
  return blocks;
}

/** Whole hours to draw: 8:00 to 18:00, widened to fit anything outside it. */
export function visibleHours(blocks: readonly { start: number; duration: number }[]): {
  from: number;
  to: number;
} {
  const from = Math.min(8, ...blocks.map((b) => Math.floor(b.start / 60)));
  const to = Math.max(18, ...blocks.map((b) => Math.ceil((b.start + b.duration) / 60)));
  return { from, to: Math.min(24, to) };
}
