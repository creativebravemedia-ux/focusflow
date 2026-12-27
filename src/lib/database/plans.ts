import type { DailyPlan } from "@/types";
import { dailyPlanSchema } from "@/lib/validation/schemas";
import { emptyPlan } from "@/lib/planner/plan";
import { db } from "./db";

/** Applies a pure change to a day's plan, creating the plan on first use. */
export async function editPlan(
  date: string,
  change: (plan: DailyPlan) => DailyPlan,
): Promise<void> {
  await db.transaction("rw", db.plans, async () => {
    const now = Date.now();
    const current = (await db.plans.get(date)) ?? emptyPlan(date, now);
    await db.plans.put(dailyPlanSchema.parse({ ...change(current), date, updatedAt: now }));
  });
}
