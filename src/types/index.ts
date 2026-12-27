import type { z } from "zod";
import type {
  activeTimerSchema,
  dailyPlanSchema,
  focusSessionSchema,
  planItemSchema,
  prioritySchema,
  segmentSchema,
  sessionKindSchema,
  taskInputSchema,
  taskSchema,
  userSettingsSchema,
} from "@/lib/validation/schemas";

/** Types are derived from the Zod schemas so the two can never drift apart. */
export type Task = z.infer<typeof taskSchema>;
export type TaskInput = z.infer<typeof taskInputSchema>;
export type Priority = z.infer<typeof prioritySchema>;
export type FocusSession = z.infer<typeof focusSessionSchema>;
export type SessionKind = z.infer<typeof sessionKindSchema>;
export type SessionStatus = FocusSession["status"];
export type Segment = z.infer<typeof segmentSchema>;
export type DailyPlan = z.infer<typeof dailyPlanSchema>;
export type PlanItem = z.infer<typeof planItemSchema>;
export type UserSettings = z.infer<typeof userSettingsSchema>;
export type ActiveTimer = z.infer<typeof activeTimerSchema>;
