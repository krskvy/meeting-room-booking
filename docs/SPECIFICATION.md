# Specification

A lightweight application for booking **one** meeting room during working hours.

Items marked **[E]** are employer requirements. Items marked **[D]** are decisions made during
implementation where the requirements were silent; the reasoning is in [DECISIONS.md](DECISIONS.md).

## Functional requirements

| ID  | Requirement                                                      | Source |
| --- | ---------------------------------------------------------------- | ------ |
| F1  | Select a date (previous / next day, date picker, Today shortcut)  | [E]    |
| F2  | View existing bookings for the selected date                      | [E]    |
| F3  | Select a booking start and end time                               | [E]    |
| F4  | Optionally enter a title                                          | [E]    |
| F5  | Create a booking                                                  | [E]    |
| F6  | Edit a booking                                                    | [E]    |
| F7  | Delete a booking, after confirmation                              | [E]    |
| F8  | Clearly distinguish available and occupied slots                  | [E]    |
| F9  | The booking date can be changed inside the form                   | [D]    |

Out of scope: authentication, a real backend or database, several rooms, recurring bookings,
calendar integrations.

## Business rules

Enforced on the client **and** on the mock server.

| ID  | Rule                                                                             | Source |
| --- | -------------------------------------------------------------------------------- | ------ |
| R1  | Start and end are within 09:00–18:00                                              | [E]    |
| R2  | Start is earlier than end                                                         | [E]    |
| R3  | Minimum duration is 30 minutes                                                    | [E]    |
| R4  | Maximum duration is 120 minutes                                                   | [E]    |
| R5  | Bookings on the same date do not overlap: `a.start < b.end && a.end > b.start`    | [E]    |
| R6  | Adjacent bookings are allowed                                                     | [E]    |
| R7  | A booking cannot be created in the past                                           | [E]    |
| R8  | On the current date, past slots are unavailable                                   | [E]    |
| R9  | Creation is disabled for past dates                                               | [E]    |
| R10 | An edited booking is excluded from its own overlap check                          | [E]    |
| R11 | The server may answer 409 even if the client considers the slot free              | [E]    |
| R12 | A booking that has already started cannot be edited or deleted                    | [D]    |
| R13 | A title is trimmed and has at most 100 characters; a blank title means "no title" | [D]    |

"In the past" means that the start minute is earlier than the current local minute. A booking that
starts in the current minute is still accepted **[D]**.

## Date and time assumptions [D]

- `date` is a calendar date (`YYYY-MM-DD`), never a UTC timestamp. Times are wall-clock `HH:mm`.
- "Today" and "now" come from the browser's local clock. The room is assumed to be in the same time
  zone as the user. A real product would use the room's time zone and the server's clock.
- Working hours never cross midnight, so a booking always belongs to exactly one date.
- Every calendar day is bookable. The requirements do not mention weekends or holidays.
- The form offers times in 15-minute steps. This is a UI convenience, not a business rule: the server
  accepts any minute and the UI displays such bookings correctly.

## API contract

| Method and path                      | Success              | Errors        |
| ------------------------------------ | -------------------- | ------------- |
| `GET /api/bookings?date=YYYY-MM-DD`  | `200` `Booking[]`    | 400, 500      |
| `POST /api/bookings`                 | `201` `Booking`      | 400, 409, 500 |
| `PATCH /api/bookings/:id` (partial)  | `200` `Booking`      | 400, 404, 409, 500 |
| `DELETE /api/bookings/:id`           | `204`                | 400 (R12), 404, 500 |

```ts
type Booking = {
  id: string;
  date: string; // YYYY-MM-DD
  start: string; // HH:mm
  end: string; // HH:mm
  title?: string;
};

// Body of every error response [D]
type ApiErrorBody = { code: string; message: string };
```

Sending `title: ""` in a `PATCH` clears the title **[D]**.

## Conflict handling [E]

When the server answers `409` the application must show a clear, actionable message, refetch the
booking list, keep the form open, preserve every entered value, allow a retry with another time, and
never overwrite or remove existing bookings.

## Application states [E]

Initial loading, empty list, loaded, loading error with retry, validation errors, mutation pending
(repeated submission disabled), success, mutation failure, conflict. None of them is communicated by
colour alone.
