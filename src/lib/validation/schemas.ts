import { z } from "zod";
import { isValidDateKey } from "@/lib/date";

// Zod can compile schemas with eval, which our Content Security Policy blocks.
// Without this, Firefox logs a policy error on every page load.
z.config({ jitless: true });

export const LIMITS = {
  title: 200,
  description: 5000,
  category: 40,
  name: 60,
  focusMinutes: { min: 1, max: 180 },
  breakMinutes: { min: 1, max: 60 },
  longBreakEvery: { min: 2, max: 10 },
  dailyGoalMinutes: { min: 5, max: 960 },
  weeklyGoalMinutes: { min: 5, max: 6720 },
  priorities: 3,
} as const;

const id = z.string().min(1).max(100);
const timestamp = z.number().int().min(0).max(8_640_000_000_000_000);
const range = ({ min, max }: { min: number; max: number }, unit = "") =>
  z
    .number({ error: `Enter a number from ${min} to ${max}${unit}.` })
    .int({ error: "Use a whole number." })
    .min(min, { error: `Enter ${min}${unit} or more.` })
    .max(max, { error: `Enter ${max}${unit} or less.` });

export const dateKeySchema = z
  .string()
  .refine(isValidDateKey, { error: "Enter a valid date." });

export const prioritySchema = z.enum(["low", "medium", "high"]);

/** Fields a person edits in the task form. */
export const taskInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: "Give the task a title." })
    .max(LIMITS.title, { error: `Keep the title under ${LIMITS.title} characters.` }),
  description: z
    .string()
    .trim()
    .max(LIMITS.description, {
      error: `Keep the description under ${LIMITS.description} characters.`,
    }),
  priority: prioritySchema,
  category: z
    .string()
    .trim()
    .max(LIMITS.category, {
      error: `Keep the category under ${LIMITS.category} characters.`,
    }),
  dueDate: dateKeySchema.nullable(),
});

export const taskSchema = taskInputSchema
  .extend({
    id,
    status: z.enum(["pending", "completed"]),
    completedAt: timestamp.nullable(),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .refine((task) => (task.status === "completed") === (task.completedAt !== null), {
    error: "A completed task needs a completion time, and a pending one must not have it.",
    path: ["completedAt"],
  });

export const sessionKindSchema = z.enum(["focus", "short-break", "long-break"]);

export const segmentSchema = z
  .object({ start: timestamp, end: timestamp })
  .refine((segment) => segment.end >= segment.start, {
    error: "A segment cannot end before it starts.",
  });

export const focusSessionSchema = z
  .object({
    id,
    kind: sessionKindSchema,
    /** completed: ran in full. interrupted: ended early, time kept. abandoned: discarded. */
    status: z.enum(["completed", "interrupted", "abandoned"]),
    taskId: id.nullable(),
    /** Title at the time, so history survives the task being deleted. */
    taskTitle: z.string().max(LIMITS.title).nullable(),
    plannedMs: z.number().int().positive(),
    /** Stretches of time the timer was actually running. */
    segments: z.array(segmentSchema).max(5000),
    startedAt: timestamp,
    endedAt: timestamp,
  })
  .refine((session) => session.endedAt >= session.startedAt, {
    error: "A session cannot end before it starts.",
    path: ["endedAt"],
  });

export const planItemSchema = z.object({
  taskId: id,
  /** Minutes after midnight, or null when the task has no set time. */
  start: z.number().int().min(0).max(1439).nullable(),
  duration: z.number().int().min(5).max(1440),
});

export const dailyPlanSchema = z.object({
  date: dateKeySchema,
  items: z.array(planItemSchema).max(500),
  priorities: z.array(id).max(LIMITS.priorities),
  /** Overrides the daily goal from settings for this day only. */
  focusGoalMinutes: range(LIMITS.dailyGoalMinutes).nullable(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

export const userSettingsSchema = z.object({
  id: z.literal("user"),
  name: z.string().trim().max(LIMITS.name, {
    error: `Keep your name under ${LIMITS.name} characters.`,
  }),
  theme: z.enum(["system", "light", "dark"]),
  focusMinutes: range(LIMITS.focusMinutes, " minutes"),
  shortBreakMinutes: range(LIMITS.breakMinutes, " minutes"),
  longBreakMinutes: range(LIMITS.breakMinutes, " minutes"),
  longBreakEvery: range(LIMITS.longBreakEvery, " sessions"),
  notifications: z.boolean(),
  sound: z.boolean(),
  dailyGoalMinutes: range(LIMITS.dailyGoalMinutes, " minutes"),
  weeklyGoalMinutes: range(LIMITS.weeklyGoalMinutes, " minutes"),
  weekStart: z.union([z.literal(0), z.literal(1)]),
  sidebarCollapsed: z.boolean(),
});

export const activeTimerSchema = z.object({
  id: z.literal("active"),
  sessionId: id,
  kind: sessionKindSchema,
  plannedMs: z.number().int().positive(),
  taskId: id.nullable(),
  taskTitle: z.string().max(LIMITS.title).nullable(),
  startedAt: timestamp,
  /** Finished running stretches. The current one lives in `runningSince`. */
  segments: z.array(segmentSchema),
  /** Epoch ms when the current stretch began, or null while paused. */
  runningSince: timestamp.nullable(),
});
