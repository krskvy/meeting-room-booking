# Acceptance criteria

A box is ticked only after the behaviour has been verified. "Evidence" names the check.

## Functional

- [ ] A1 Date can be changed with previous, next, Today and the date picker
- [ ] A2 Bookings of the selected date are shown on a 09:00–18:00 timeline
- [ ] A3 Free, booked and unavailable slots differ in text as well as in style
- [ ] A4 A booking can be created, with or without a title
- [ ] A5 A booking can be edited
- [ ] A6 A booking can be deleted after confirmation

## Business rules (client and server)

- [ ] B1 Start and end within 09:00–18:00
- [ ] B2 Start earlier than end
- [ ] B3 At least 30 minutes (exactly 30 accepted)
- [ ] B4 At most 120 minutes (exactly 120 accepted)
- [ ] B5 No overlaps on the same date
- [ ] B6 Adjacent bookings accepted
- [ ] B7 No creation in the past
- [ ] B8 Past slots of the current date unavailable
- [ ] B9 Creation disabled for past dates
- [ ] B10 Editing excludes the booking's own ID from the overlap check
- [ ] B11 Bookings that have started are read-only (own decision R12)

## Conflict (critical)

**C1. Create conflict**
Given the form is open and the chosen slot looks free,
and another user has booked that slot in the meantime,
when I submit the form and the server answers 409,
then

- [ ] a clear message tells me what happened and what to do
- [ ] the booking list is refetched and shows the other booking
- [ ] the form stays open with my date, time and title
- [ ] I can choose another time and save successfully
- [ ] the other booking is unchanged

**C2. Edit conflict**

- [ ] Given I am editing a booking, when the server answers 409, then the same behaviour applies and my
      original booking is unchanged

## States

- [ ] S1 Initial loading
- [ ] S2 Empty list
- [ ] S3 Loading error with a working retry
- [ ] S4 Validation messages next to the fields
- [ ] S5 Pending mutation; a second submission is impossible
- [ ] S6 Success feedback
- [ ] S7 Mutation failure keeps the form and its values

## Quality

- [ ] Q1 Keyboard operation, visible focus, labelled controls, dialog focus management
- [ ] Q2 Usable at 375 px width
- [ ] Q3 Lint, type check, unit, integration and E2E tests pass
- [ ] Q4 Production build works, including the service worker
- [ ] Q5 Live demo deployed and verified
