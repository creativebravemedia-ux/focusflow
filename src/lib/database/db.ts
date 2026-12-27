import Dexie, { type EntityTable } from "dexie";
import type { ActiveTimer, DailyPlan, FocusSession, Task, UserSettings } from "@/types";
import { applyMigrations, MIGRATIONS } from "./migrations";

export const DATABASE_NAME = "focusflow";

export class FocusFlowDatabase extends Dexie {
  declare tasks: EntityTable<Task, "id">;
  declare sessions: EntityTable<FocusSession, "id">;
  declare plans: EntityTable<DailyPlan, "date">;
  declare settings: EntityTable<UserSettings, "id">;
  declare activeTimer: EntityTable<ActiveTimer, "id">;

  constructor(name = DATABASE_NAME) {
    super(name);
    applyMigrations(this, MIGRATIONS);
  }
}

export const db = new FocusFlowDatabase();
