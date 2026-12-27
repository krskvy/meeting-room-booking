import { describe, expect, it, vi } from 'vitest';
import { installMockApi, TODAY, TOMORROW, YESTERDAY } from '../../test/mockApi';

/** Plain HTTP calls: these tests bypass the client code and its validation completely. */
const call = (method: string, path = '', body?: unknown) =>
  fetch(`${window.location.origin}/api/bookings${path}`, {
    method,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

const valid = { date: TOMORROW, start: '10:00', end: '11:00' };

describe('GET /api/bookings', () => {
  it('returns the bookings of one date, sorted by start', async () => {
    installMockApi([
      { ...valid, start: '15:00', end: '16:00' },
      valid,
      { ...valid, date: TODAY, start: '13:00', end: '14:00' },
    ]);
    const response = await call('GET', `?date=${TOMORROW}`);
    expect(response.status).toBe(200);
    const starts = ((await response.json()) as { start: string }[]).map(({ start }) => start);
    expect(starts).toEqual(['10:00', '15:00']);
  });

  it.each(['', '?date=2030-02-30', '?date=tomorrow'])('answers 400 for "%s"', async (query) => {
    installMockApi();
    expect((await call('GET', query)).status).toBe(400);
  });

  it('answers 500 in the server error scenario', async () => {
    installMockApi([], { failReads: true });
    expect((await call('GET', `?date=${TOMORROW}`)).status).toBe(500);
  });
});

describe('POST /api/bookings', () => {
  it('creates a booking and trims the title', async () => {
    const { store } = installMockApi();
    const response = await call('POST', '', { ...valid, title: '  Planning ' });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ ...valid, title: 'Planning' });
    expect(store.findAll()).toHaveLength(1);
  });

  it.each([
    ['malformed JSON', '{'],
    ['missing fields', { date: TOMORROW }],
    ['an invalid time', { ...valid, start: '25:00' }],
    ['a long title', { ...valid, title: 'x'.repeat(101) }],
    ['a time outside working hours', { ...valid, start: '08:00', end: '09:00' }],
    ['an end before the start', { ...valid, start: '12:00' }],
    ['a booking under 30 minutes', { ...valid, end: '10:29' }],
    ['a booking over 120 minutes', { ...valid, end: '12:01' }],
    ['a past date', { ...valid, date: YESTERDAY }],
    ['a past time today', { ...valid, date: TODAY }],
  ])('answers 400 for %s', async (_, body) => {
    const { store } = installMockApi();
    expect((await call('POST', '', body)).status).toBe(400);
    expect(store.findAll()).toHaveLength(0);
  });

  it('answers 409 for an overlap and accepts adjacent bookings', async () => {
    const { store } = installMockApi([valid]);
    expect((await call('POST', '', { ...valid, start: '10:30', end: '11:30' })).status).toBe(409);
    expect(store.findAll()).toHaveLength(1);
    expect((await call('POST', '', { ...valid, start: '11:00', end: '12:00' })).status).toBe(201);
    expect((await call('POST', '', { ...valid, start: '09:00', end: '10:00' })).status).toBe(201);
  });

  it('simulates one competing booking in the conflict scenario', async () => {
    const { store } = installMockApi([], { conflictOnNextWrite: true });
    expect((await call('POST', '', valid)).status).toBe(409);
    expect(store.findAll()).toMatchObject([{ ...valid, title: 'Booked by a colleague' }]);
    expect((await call('POST', '', { ...valid, start: '11:00', end: '12:00' })).status).toBe(201);
  });
});

describe('PATCH /api/bookings/:id', () => {
  it('updates a booking that overlaps only itself', async () => {
    const { bookings } = installMockApi([{ ...valid, title: 'Planning' }]);
    const response = await call('PATCH', `/${bookings[0]?.id}`, { end: '11:30' });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...bookings[0], end: '11:30' });
  });

  it('clears the title when it is empty', async () => {
    const { bookings, store } = installMockApi([{ ...valid, title: 'Planning' }]);
    await call('PATCH', `/${bookings[0]?.id}`, { title: '' });
    expect(store.findAll()[0]?.title).toBeUndefined();
  });

  it('checks the rules against the merged booking', async () => {
    const { bookings, store } = installMockApi([valid, { ...valid, start: '11:00', end: '12:00' }]);
    const path = `/${bookings[0]?.id}`;
    expect((await call('PATCH', path, { end: '11:30' })).status).toBe(409);
    expect((await call('PATCH', path, { end: '09:30' })).status).toBe(400);
    expect((await call('PATCH', path, { date: YESTERDAY })).status).toBe(400);
    expect(store.findAll()).toEqual(bookings);
  });

  it('answers 404 for an unknown booking', async () => {
    installMockApi();
    expect((await call('PATCH', '/unknown', { end: '11:30' })).status).toBe(404);
  });
});

describe('DELETE /api/bookings/:id', () => {
  it('deletes a booking once', async () => {
    const { bookings, store } = installMockApi([valid]);
    expect((await call('DELETE', `/${bookings[0]?.id}`)).status).toBe(204);
    expect(store.findAll()).toHaveLength(0);
    expect((await call('DELETE', `/${bookings[0]?.id}`)).status).toBe(404);
  });
});

it('refuses to change or delete a booking that has started', async () => {
  const { bookings, store } = installMockApi([{ date: TODAY, start: '11:30', end: '12:30' }]);
  const path = `/${bookings[0]?.id}`;
  expect((await call('PATCH', path, { start: '14:00', end: '15:00' })).status).toBe(400);
  expect((await call('DELETE', path)).status).toBe(400);
  expect(store.findAll()).toEqual(bookings);
});

it('replaces the data on a new day', () => {
  const { store } = installMockApi([valid]);
  vi.setSystemTime(new Date(2030, 0, 16, 9, 0));
  expect(store.findAll()).toEqual([]);
});
