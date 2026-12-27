# Decisions and trade-offs

**1. Feature-oriented structure without a state library.** The app has one screen and one entity.
TanStack Query, React Hook Form and two `useState` calls cover all state. Redux, repositories or a
service layer would add indirection without solving a problem that exists here.

**2. Client and mock server share the pure rule functions.** The server runs the rules itself on every
write and never trusts the client, but imports the same functions instead of a second copy. A copy could
drift silently; a shared module cannot. The trade-off is that a bug in a rule affects both sides, so the
rules have the densest tests, and the HTTP handlers are also tested directly without the UI. With a real
backend the server would have its own implementation.

**3. Bookings that have started are read-only.** The requirements do not define editing or deleting
historical bookings. Changing them would rewrite the record of how the room was used, so both the UI and
the server refuse (`400 BOOKING_LOCKED`). The trade-off: a meeting that is in progress cannot be
shortened or released early.

**4. No optimistic updates.** Conflicts are an expected outcome here. Showing a booking and then taking
it away is worse than waiting for the server's answer.

**5. Native date input and native selects.** They need no extra date library, work with keyboards and
screen readers, and use the platform picker on phones. The trade-off is that the date picker looks
different in each browser.

**6. Invalid times are not offered.** Past and booked start times are disabled options with a text
reason, and end times are limited to 30–120 minutes after the start. Validation still runs, because the
date can change and availability can become stale.

**7. Changing the start moves the end.** The duration is kept where possible, as in common calendar
applications, and shortened if the next booking or the end of the day is closer.

**8. Mock data in `localStorage`.** Bookings survive a reload, and two tabs behave like two users, which
makes a genuine 409 reproducible. The data belongs to one browser and is replaced with fresh demo data
on the first visit of a new day. `localStorage` has no transactions, so two exactly simultaneous writes
from two tabs could race; a real backend needs a database constraint.

**9. Demo scenarios are explicit.** `?demo=conflict` and `?demo=server-error` are the only ways to make
the mock misbehave, and the app shows a notice while one is active. They also work in the deployed demo,
because reviewers need them there.

**10. Refetch before closing the dialog.** After a successful write, the dialog waits for the refreshed
list, so the user never sees an outdated timeline. The cost is one more short request while pending.

**11. Versions.** Newest stable releases, with two exceptions: TypeScript 6.0 (typescript-eslint does not
support 7 yet) and ESLint 9 (eslint-plugin-jsx-a11y does not support 10 yet).
