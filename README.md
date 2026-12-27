# FocusFlow

**Less planning. More focused work.**

FocusFlow is a free, open-source web app for planning your day, working through tasks with a focus timer, and seeing where your time went. There is no account and no server: everything you enter stays in your browser.

**[Try it live](https://focusflow-nine-delta.vercel.app)**

![The FocusFlow home page, with today's focus time and task list](docs/screenshots/home-light.png)

## Features

- **Tasks** with priorities, due dates, descriptions and categories. Search, filter and sort them.
- **Focus timer** with short and long breaks. It works from timestamps, so refreshing the page, switching tabs or closing the laptop does not throw it off.
- **Daily planner** with up to three top priorities, a goal for the day and a schedule that shows your real focus time next to your plan.
- **Analytics** for daily and weekly focus, completed tasks, streaks and goals, worked out only from what you recorded.
- **Backups**: export everything to JSON, then merge or restore it. Files are fully checked before anything is changed.
- Light and dark themes, keyboard shortcuts (press `?`), and layouts for phone, tablet and desktop.

## Screenshots

These show sample data.

| Focus | Planner |
| --- | --- |
| ![Focus timer](docs/screenshots/focus-dark.png) | ![Daily planner](docs/screenshots/planner-light.png) |
| **Analytics** | **Tasks** |
| ![Analytics](docs/screenshots/analytics-light.png) | ![Task list](docs/screenshots/tasks-dark.png) |

## Privacy

- Data is stored in IndexedDB on your device. FocusFlow has no backend, analytics or trackers.
- In production, a Content Security Policy stops the page from connecting to any other server.
- Clearing your browser's site data deletes your FocusFlow data. Export a backup now and then.

## Run it locally

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/creativebravemedia-ux/focusflow.git
cd focusflow
npm install
npm run dev
```

Open <http://localhost:3000>. For the production version, run `npm run build` and then `npm start`.

| Command | What it does |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript in strict mode |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright). Run `npm run build` first, and `npx playwright install chromium` once |

## Built with

Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Lucide, Zustand, Dexie, Zod, Recharts, Vitest and Playwright.

## How sessions are counted

| Result | When | Counts as focus time |
| --- | --- | --- |
| Completed | The timer ran out, even if nobody was watching | Yes |
| Ended early | You chose **End early** | Yes, the time you worked |
| Discarded | You reset it, or left it paused for 12 hours | No |

Sessions under a minute are not recorded. A running timer keeps counting while the computer sleeps; you can delete a session from the history if you had walked away.

## Known limitations

- Data does not sync between devices or browsers. Use a backup to move it.
- A tab has to stay open for the end-of-session sound and notification. Browsers may delay them by up to a minute in background tabs.
- Chrome on Android does not support this kind of notification.
- The app needs to load from its server or dev server; it does not work offline yet.

## Roadmap

- Install as an app and work offline
- Recurring tasks
- Subtasks
- Translations

Ideas are welcome in the issues.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE)
