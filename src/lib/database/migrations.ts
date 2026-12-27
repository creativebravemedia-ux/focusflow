import type Dexie from "dexie";
import type { Transaction } from "dexie";

export interface Migration {
  version: number;
  /** Only tables whose indexes change. `null` drops a table. */
  stores: Record<string, string | null>;
  /** Runs once, inside the upgrade transaction. If it throws, nothing changes. */
  upgrade?: (tx: Transaction) => PromiseLike<unknown>;
}

/**
 * Append only. Never edit a released entry: people already have it on disk.
 * To change the schema, add the next version and an `upgrade` that rewrites
 * existing rows, then cover it in tests/unit/database.test.ts.
 */
export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    stores: {
      tasks: "id",
      sessions: "id, endedAt, taskId",
      plans: "date",
      settings: "id",
      activeTimer: "id",
    },
  },
];

export function applyMigrations(db: Dexie, migrations: readonly Migration[]): void {
  let previous = 0;
  for (const { version, stores, upgrade } of migrations) {
    if (version <= previous) {
      throw new Error(`Migration ${version} must come after ${previous}.`);
    }
    previous = version;
    const declared = db.version(version).stores(stores);
    if (upgrade) declared.upgrade(upgrade);
  }
}
