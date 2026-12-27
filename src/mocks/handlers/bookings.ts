import { delay, http, HttpResponse } from 'msw';
import {
  bookingInputSchema,
  isoDateSchema,
  type BookingInput,
} from '../../features/bookings/model/booking';
import { findOverlap, findSlotViolation, isInPast } from '../../features/bookings/model/rules';
import type { BookingStore } from '../store/bookingStore';

export type MockScenario = {
  /** Another user takes the requested slot just before the next write is processed. */
  conflictOnNextWrite?: boolean;
  /** Every read fails with 500. */
  failReads?: boolean;
};

type Options = { store: BookingStore; latencyMs?: number; scenario?: MockScenario };

const errorResponse = (status: number, code: string, message: string) =>
  HttpResponse.json({ code, message }, { status });

const notFound = () => errorResponse(404, 'NOT_FOUND', 'This booking no longer exists.');

const locked = () =>
  errorResponse(400, 'BOOKING_LOCKED', 'A booking that has started cannot be changed.');

const invalidBody = (message = 'The booking data is invalid.') =>
  errorResponse(400, 'INVALID_BODY', message);

/** An empty title means "no title" and is not stored. */
const normalize = <T extends BookingInput>(booking: T): T => ({
  ...booking,
  title: booking.title || undefined,
});

const readJson = (request: Request): Promise<unknown> => request.json().catch(() => undefined);

export function createBookingHandlers({ store, latencyMs = 0, scenario = {} }: Options) {
  function simulateCompetingBooking({ date, start, end }: BookingInput) {
    if (!scenario.conflictOnNextWrite) return;
    if (findOverlap({ date, start, end }, store.findAll())) return;
    scenario.conflictOnNextWrite = false;
    store.insert({ date, start, end, title: 'Booked by a colleague' });
  }

  /** Enforces the business rules without relying on any client-side check. */
  function rejectInvalid(input: BookingInput, ignoreId?: string) {
    const violation = findSlotViolation(input, new Date());
    if (violation) return errorResponse(400, violation.code, violation.message);

    simulateCompetingBooking(input);

    if (findOverlap(input, store.findAll(), ignoreId)) {
      return errorResponse(409, 'BOOKING_CONFLICT', 'This time has already been booked.');
    }
    return undefined;
  }

  return [
    http.get('*/api/bookings', async ({ request }) => {
      await delay(latencyMs);
      if (scenario.failReads) {
        return errorResponse(500, 'INTERNAL_ERROR', 'Simulated server error.');
      }
      const date = isoDateSchema.safeParse(new URL(request.url).searchParams.get('date'));
      if (!date.success) return errorResponse(400, 'INVALID_DATE', 'Use ?date=YYYY-MM-DD.');

      const bookings = store.findAll().filter((booking) => booking.date === date.data);
      return HttpResponse.json(bookings.sort((a, b) => a.start.localeCompare(b.start)));
    }),

    http.post('*/api/bookings', async ({ request }) => {
      await delay(latencyMs);
      const body = bookingInputSchema.safeParse(await readJson(request));
      if (!body.success) return invalidBody(body.error.issues[0]?.message);

      const input = normalize(body.data);
      return rejectInvalid(input) ?? HttpResponse.json(store.insert(input), { status: 201 });
    }),

    http.patch<{ id: string }>('*/api/bookings/:id', async ({ request, params }) => {
      await delay(latencyMs);
      const body = bookingInputSchema.partial().safeParse(await readJson(request));

      const existing = store.findById(params.id);
      if (!existing) return notFound();
      if (!body.success) return invalidBody(body.error.issues[0]?.message);
      if (isInPast(existing, new Date())) return locked();

      const updated = normalize({ ...existing, ...body.data });
      const rejection = rejectInvalid(updated, existing.id);
      if (rejection) return rejection;

      store.replace(updated);
      return HttpResponse.json(updated);
    }),

    http.delete<{ id: string }>('*/api/bookings/:id', async ({ params }) => {
      await delay(latencyMs);
      const existing = store.findById(params.id);
      if (!existing) return notFound();
      if (isInPast(existing, new Date())) return locked();

      store.remove(existing.id);
      return new HttpResponse(null, { status: 204 });
    }),
  ];
}
