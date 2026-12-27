# Meeting room booking

A small application for booking one meeting room between 09:00 and 18:00. It was built as a frontend
technical assessment for Mad Devs.

**Live demo:** not deployed yet, see [Deployment](#deployment).

| Daily timeline                        | Recovery from a server conflict            |
| ------------------------------------- | ------------------------------------------ |
| ![Timeline](docs/screenshots/day.png) | ![Conflict](docs/screenshots/conflict.png) |

## Getting started

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command                                                     | Purpose                                                |
| ----------------------------------------------------------- | ------------------------------------------------------ |
| `npm test`                                                  | Unit and integration tests                             |
| `npx playwright install chromium`                           | Browser for the E2E tests (once)                       |
| `npm run test:e2e`                                          | E2E tests against the production build                 |
| `npm run lint`, `npm run typecheck`, `npm run format:check` | Static checks                                          |
| `npm run build`, then `npm run preview`                     | Production build in `dist/`, and a local server for it |

## Features

- Daily timeline with booked, available, past and too-short times, each labelled in text
- Previous day, next day, Today and a date picker
- Create, edit and delete with confirmation; the form can also move a booking to another date
- Past and booked times are not selectable; all rules are checked again on submit and on the server
- Recovery from server conflicts without losing input
- Loading, empty, error, pending and success states
- Usable by keyboard and on small screens

## Demonstrating a conflict

**With two tabs.** Both tabs share the mock server's data, so they act like two users.

1. Open the app in two separate windows, side by side, and open the form for the same free slot in both.
2. Save in the first window, then save in the second.

If you switch tabs instead, the app refetches on focus and may warn you before you submit.

**With one tab.** Open the app with `?demo=conflict`. A colleague takes your slot just before your next
save. This happens once per page load, and a notice says that the mode is active. When you edit a booking
in this mode, move it to a free time.

`?demo=server-error` makes loading fail, to show the error state. Without these parameters the mock never
fails on purpose.

### How it is handled

On a `409`, the mutation refetches the bookings while the dialog stays open with all its values. An alert
explains what happened, the taken time is marked next to the field, and the user picks another time and
saves again. Nothing is updated optimistically, so existing bookings are never overwritten.

## Architecture

React 19, TypeScript (strict), Vite, Material UI, TanStack Query, React Hook Form, Zod, MSW, Vitest, React
Testing Library and Playwright.

```text
src/features/bookings/
  model/        rules, timeline and schemas as pure functions
  api/          HTTP client
  hooks/        TanStack Query hooks
  components/   page, timeline, dialogs
src/mocks/      mock server: request handlers, storage, demo scenarios
```

**Business rules** live in [`rules.ts`](src/features/bookings/model/rules.ts). Times are compared as minutes
since midnight and the current time is an argument, so tests use a fixed clock. The form and the mock server
both run these functions; the server parses and checks every request itself.

More detail: [specification](docs/SPECIFICATION.md) · [architecture](docs/ARCHITECTURE.md) ·
[acceptance criteria](docs/ACCEPTANCE_CRITERIA.md) · [plan](docs/IMPLEMENTATION_PLAN.md) ·
[decisions](docs/DECISIONS.md) · [testing](docs/TESTING.md)

## Main decisions

- **Bookings that have started are read-only.** The requirements leave this open. It protects the history,
  but a running meeting cannot be ended early.
- **The mock server shares the rule functions with the client** instead of duplicating them. A bug in a rule
  would affect both, so the rules are the most heavily tested part.
- **Native date input and selects** instead of a date-picker library.
- **No global state library.** Server state is in TanStack Query, the rest is local.

## Known limitations

- Bookings are stored in this browser's `localStorage` and replaced with fresh demo data each new day.
- "Now" is the browser's local time. The room is assumed to be in the user's time zone.
- Weekends and holidays can be booked like any other day.
- The demo needs service workers, so it does not run where they are blocked.
- Tested in Chromium only.

## With more time

- CI that runs all checks on each push
- Firefox and Safari in the E2E suite, and a test with a screen reader
- The selected date in the URL, so that a day can be shared
- Ending a running meeting early

## Deployment

The app is a static site and needs no environment variables. MSW's worker is in `public/`, so it is part of
the build.

- **Vercel:** import the repository. The Vite preset is detected (build `npm run build`, output `dist`).
  From the command line: `npx vercel login`, then `npx vercel --prod`.
- **Netlify:** `npm run build`, `npx netlify login`, then `npx netlify deploy --prod --dir dist`.

Afterwards, open the URL, create a booking and reload the page. Serve the app from the root of a domain.

## Development time and use of AI

The code, tests and documentation were written by Claude Code (Claude Opus 5.6) from a detailed prompt that
set the requirements, the stack and the process.

- **AI execution time:** about 15 minutes, from the session's timestamps on 2026-12-27.
- **Human time** (writing the prompt, review): not measured here.

The assistant ran the tests and checks described in [TESTING.md](docs/TESTING.md) and reviewed its own code.
The conversation is in [AI_TRANSCRIPT.md](docs/AI_TRANSCRIPT.md).
