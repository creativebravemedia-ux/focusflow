import type { UserSettings } from "@/types";
import { userSettingsSchema } from "@/lib/validation/schemas";
import { db } from "./db";

export const DEFAULT_SETTINGS: UserSettings = {
  id: "user",
  name: "",
  theme: "system",
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakEvery: 4,
  notifications: false,
  sound: true,
  dailyGoalMinutes: 120,
  weeklyGoalMinutes: 600,
  weekStart: 1,
  sidebarCollapsed: false,
};

/**
 * Reads stored settings field by field, so one missing or damaged value falls
 * back to its default instead of losing every other preference.
 */
export function repairSettings(stored: unknown): UserSettings {
  if (typeof stored !== "object" || stored === null) return DEFAULT_SETTINGS;
  const whole = userSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...stored });
  if (whole.success) return whole.data;
  const broken = new Set(whole.error.issues.map((issue) => String(issue.path[0])));
  const healthy = Object.fromEntries(Object.entries(stored).filter(([key]) => !broken.has(key)));
  return userSettingsSchema.parse({ ...DEFAULT_SETTINGS, ...healthy });
}

export async function getSettings(): Promise<UserSettings> {
  return repairSettings(await db.settings.get("user"));
}

export async function updateSettings(change: Partial<Omit<UserSettings, "id">>): Promise<void> {
  await db.transaction("rw", db.settings, async () => {
    const current = await getSettings();
    await db.settings.put(userSettingsSchema.parse({ ...current, ...change }));
  });
}
