# Contributing to FocusFlow

Thanks for helping. Bug reports, fixes, docs and ideas are all welcome.

## Before you start

For anything larger than a small fix, open an issue first so we can agree on the approach.

## Setup

```bash
npm install
npx playwright install
npm run dev
```

## Making a change

1. Create a branch from `main`.
2. Keep the change to one topic, and add tests for behaviour you add or fix.
3. Run the same checks as CI:

   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   npm run test:e2e
   ```

   The browser tests run in Chromium, Firefox and WebKit. Add `-- --project chromium` for a quicker run in one.

4. Open a pull request that says what changed and how you checked it.

## Ground rules

- **Local first.** No accounts, tracking or requests to other servers.
- **No invented numbers.** Statistics come from stored data, or an empty state is shown.
- **Logic stays out of components.** Calculations go in `src/lib` as pure functions with tests.
- **Every control works**, including by keyboard and in both themes.
- **Think before adding a dependency.** Say in the pull request why it is needed.

## Changing the database

People's data is on their devices, so migrations have to be right the first time.

1. Add a new entry to `src/lib/database/migrations.ts`. Never edit a released one.
2. Update the Zod schema in `src/lib/validation/schemas.ts`.
3. If the backup format changes, raise `BACKUP_VERSION` and keep reading older files.
4. Add a test that upgrades existing rows.

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
