# Acceptance criteria

A box is ticked only after the behaviour has been verified. The kind of check is given in
brackets; test files are listed in [TESTING.md](TESTING.md). C1 is covered by integration and E2E tests, C2
by an integration test.

## Functional

- [x] A1 Date can be changed with previous, next, Today and the date picker _(integration)_
- [x] A2 Bookings of the selected date are shown on a 09:00–18:00 timeline _(unit, integration)_
- [x] A3 Free, booked and unavailable slots differ in text as well as in style _(integration, screenshots)_
- [x] A4 A booking can be created, with or without a title _(integration, E2E)_
- [x] A5 A booking can be edited _(integration, E2E)_
- [x] A6 A booking can be deleted after confirmation _(integration, E2E)_

## Business rules (client and server)

- [x] B1 Start and end within 09:00–18:00 _(unit, server)_
- [x] B2 Start earlier than end _(unit, server)_
- [x] B3 At least 30 minutes (exactly 30 accepted) _(unit, server)_
- [x] B4 At most 120 minutes (exactly 120 accepted) _(unit, server)_
- [x] B5 No overlaps on the same date _(unit, server, integration, E2E)_
- [x] B6 Adjacent bookings accepted _(unit, server)_
- [x] B7 No creation in the past _(unit, server, integration)_
- [x] B8 Past slots of the current date unavailable _(unit, integration)_
- [x] B9 Creation disabled for past dates _(integration, E2E)_
- [x] B10 Editing excludes the booking's own ID from the overlap check _(unit, server, integration)_
- [x] B11 Bookings that have started are read-only (own decision R12) _(server, integration)_

## Conflict (critical)

**C1. Create conflict**
Given the form is open and the chosen slot looks free,
and another user has booked that slot in the meantime,
when I submit the form and the server answers 409,
then

- [x] a clear message tells me what happened and what to do
- [x] the booking list is refetched and shows the other booking
- [x] the form stays open with my date, time and title
- [x] I can choose another time and save successfully
- [x] the other booking is unchanged

**C2. Edit conflict**

- [x] Given I am editing a booking, when the server answers 409, then the same behaviour applies and my
      original booking is unchanged

## States

- [x] S1 Initial loading _(integration)_
- [x] S2 Empty list _(integration)_
- [x] S3 Loading error with a working retry _(integration)_
- [x] S4 Validation messages next to the fields _(integration, E2E)_
- [x] S5 Pending mutation; a second submission is impossible _(integration)_
- [x] S6 Success feedback _(integration, E2E)_
- [x] S7 Mutation failure keeps the form and its values _(integration)_

## Quality

- [x] Q1 Keyboard operation, visible focus, labelled controls, dialog focus management _(axe and keyboard checks, see TESTING.md)_
- [x] Q2 Usable at 375 px width _(E2E on a mobile viewport, screenshots)_
- [x] Q3 Lint, type check, unit, integration and E2E tests pass _(see TESTING.md)_
- [x] Q4 Production build works, including the service worker _(E2E runs on the production build)_
- [x] Q5 Live demo deployed and verified _(E2E suite run against <https://meeting-room-booking-iota-silk.vercel.app>)_
