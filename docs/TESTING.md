# Testing

The suite concentrates on the business rules and on conflict recovery. Coverage percentage is not a goal.

## Commands

| Command                              | What it runs                                               |
| ------------------------------------ | ---------------------------------------------------------- |
| `npm test`                           | Unit and integration tests (Vitest, jsdom)                 |
| `npm run test:watch`                 | The same in watch mode                                     |
| `npx playwright install chromium`    | One-time browser download for the E2E tests                |
| `npm run test:e2e`                   | Builds the app and runs Playwright on the production build |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript                                        |

Vite allows one preview server per project, so stop `npm run preview` before `npm run test:e2e`.

## Layers

| Layer       | Files                                 | Covers                                                                                   |
| ----------- | ------------------------------------- | ---------------------------------------------------------------------------------------- |
| Unit        | `rules`, `timeline`, `dateTime` tests | Every rule and its limits, overlap variants, free slots, date and midnight boundaries    |
| Server      | `mocks/handlers/bookings.test.ts`     | Each status code and rule through plain HTTP, without any client code                    |
| API client  | `api/bookingsApi.test.ts`             | Round trip; every kind of failure becomes an `ApiError`                                  |
| Integration | `components/BookingsPage.test.tsx`    | The whole app against the mock API: states, forms, conflicts, repeated submission, focus |
| E2E         | `e2e/bookings.spec.ts`                | Full workflow, prevention, conflict between two tabs, demo scenario; desktop and mobile  |

## Determinism

- Unit and integration tests run at Tuesday 2030-01-15 12:00 local time. Only `Date` is faked.
- E2E tests fix the browser clock at 2030-01-15 09:00. The mock API runs in the page and uses the same clock.
- No test needs the network. Mock latency is 0 in Vitest.
- Conflicts are created on purpose: integration tests insert a booking into the mock store while the form
  is open, and the E2E test books the slot in a second tab.

## Results

Run on 2026-12-27, macOS, Node 22.24, Chromium from Playwright 1.66:

| Check                                             | Result                               |
| ------------------------------------------------- | ------------------------------------ |
| `npm run lint`, `typecheck`, `format:check`       | no errors                            |
| `npm test`                                        | 97 passed                            |
| `npm test` in Auckland and Los Angeles time zones | 97 passed in each                    |
| `npm run test:e2e`                                | 8 passed (4 scenarios × 2 viewports) |
| `npm run build`                                   | succeeds                             |

One-off checks that are not part of the repository:

- The E2E suite against the live demo on 2026-12-28: 8 passed.
- axe-core on the page, form, conflict, delete and loading-error states: no violations.
- Keyboard: tab order, opening a slot with Enter, Escape returns focus, focus after a deletion, typing a date.
- No horizontal scrolling at 320 px and 375 px.
- Four deliberate defects (no refetch after a 409, submit button not disabled, an edit conflicting with
  itself, adjacent bookings treated as overlapping) each made at least one test fail.

## Remaining gaps

- Only Chromium is tested; Firefox and Safari are not.
- No test with a real screen reader. The axe result is not a claim of WCAG compliance.
- The periodic refresh of the current time is covered only indirectly.
