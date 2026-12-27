# Architecture

A single-page React application with one feature, `bookings`. There is no global client-state store:
server data lives in TanStack Query, form data in React Hook Form, and the selected date and open
dialog in `useState`.

## Directory structure

```text
src/
  main.tsx               starts the mock API, then mounts the app
  app/                   providers, theme, query client, application shell
  features/bookings/
    model/               domain: types and schemas, rules, timeline, form schema (no React)
    api/                 HTTP client for /api/bookings and ApiError
    hooks/               TanStack Query hooks
    components/          page, timeline, dialogs
  shared/utils/          calendar date and time helpers, useNow
  mocks/
    handlers/            MSW request handlers: HTTP semantics and rule enforcement
    store/               booking storage and seed data
    browser.ts           worker setup and demo scenarios
  test/                  test setup and render helpers
e2e/                     Playwright specs
```

## Layers and dependency direction

```text
components ──> hooks (TanStack Query) ──> api (fetch) ──HTTP──> mocks/handlers ──> mocks/store
     │                                     │                          │
     └────────────────> model (pure functions and schemas) <──────────┘
```

- **Domain (`model/`)** knows nothing about React, HTTP or storage. The current time is always passed
  in as an argument, so every rule can be tested with a fixed clock.
- **API (`api/`)** is the only place that calls `fetch`. It validates response bodies and converts every
  failure into an `ApiError` with an HTTP status (0 when there was no response).
- **Query (`hooks/`)** owns caching and refetching. Query key: `['bookings', date]`.
- **Mock server (`mocks/`)** parses untrusted input and runs the rules itself on every write. Production
  UI code does not import from it; only `main.tsx` does, as a separate chunk loaded before the app mounts.

### Replacing the mock with a real backend

Render the app directly in `main.tsx` instead of after `startMockApi()`, and serve `/api/bookings` from the same origin (or
change the base URL in `bookingsApi.ts`). Components and hooks stay as they are.

## Data flow

**Read.** `BookingsPage` holds the selected date → `useBookings(date)` fetches it → `buildTimeline()`
turns bookings plus the current time into booked, free and blocked segments → `Timeline` renders them.

**Write.** `BookingFormDialog` validates with the Zod form schema, which delegates to the domain rules
and reads the latest cached bookings → mutation → server validates again → on success the booking
queries are refetched, then the dialog closes.

**Conflict.**

```text
submit ─> POST/PATCH ─> 409
                         ├─ mutation onError: invalidate ['bookings'] and wait for the refetch
                         ├─ dialog stays mounted, so React Hook Form keeps all values
                         ├─ alert explains what happened
                         └─ validation re-runs on fresh data and marks the occupied time
```

Nothing is updated optimistically, so there is nothing to roll back and the list always shows what the
server confirmed.
