import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { installMockApi, server, TOMORROW } from '../../../test/mockApi';
import { ApiError } from './ApiError';
import { createBooking, deleteBooking, getBookings, updateBooking } from './bookingsApi';

const input = { date: TOMORROW, start: '10:00', end: '11:00', title: 'Planning' };

it('creates, reads, updates and deletes through the API', async () => {
  installMockApi();
  const created = await createBooking(input);
  expect(await getBookings(TOMORROW)).toEqual([created]);
  expect(await updateBooking(created.id, { end: '10:30' })).toEqual({ ...created, end: '10:30' });
  await deleteBooking(created.id);
  expect(await getBookings(TOMORROW)).toEqual([]);
});

it.each([
  ['an HTTP error', () => HttpResponse.json({ message: 'Taken.' }, { status: 409 }), 409, 'Taken.'],
  ['an error without a JSON body', () => new HttpResponse('oops', { status: 502 }), 502, /failed/],
  ['a network failure', () => HttpResponse.error(), 0, /could not be reached/],
  ['an unexpected body', () => HttpResponse.html('<p>Hi</p>'), 200, /unexpected response/],
])('turns %s into an ApiError', async (_, respond, status, message) => {
  server.use(http.post('*/api/bookings', respond));
  const error = await createBooking(input).catch((reason: unknown) => reason);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status });
  expect((error as ApiError).message).toMatch(message);
});
