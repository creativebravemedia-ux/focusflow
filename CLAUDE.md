# FocusFlow

Local-first planner and focus timer. Next.js App Router, all client-side data, no backend.

@AGENTS.md

## Commands

`npm run dev`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, then `npm run test:e2e` (it tests the production build).

## Where things are

- `src/lib/validation/schemas.ts`: Zod schemas. Types in `src/types` are inferred from them.
- `src/lib/database`: Dexie tables, migrations and every write. Components never write to `db` directly.
- `src/lib/timer/engine.ts`: pure timer logic; `now` is always an argument.
- `src/lib/{analytics,planner,tasks}`: pure calculations, unit tested.
- `src/lib/export/backup.ts`: backup format, validation, import.
- `src/hooks/use-data.ts`: live queries. `undefined` means loading.
- `src/stores/ui-store.ts`: Zustand, only for state that need not outlive the visit.
- `src/components/shell`: layout, database gate, timer watcher, shortcuts.

## Rules

- The timer derives time from timestamps. Never count ticks.
- The active timer is one row in IndexedDB shared by all tabs. Change it only in a transaction.
- Migrations are append only.
- Days are local `YYYY-MM-DD` keys; use `src/lib/date.ts`, not raw millisecond maths.
- No requests to other servers, no tracking, no invented statistics.
- UI components in `src/components/ui` come from shadcn on Base UI: compose with `render`, not `asChild`.
