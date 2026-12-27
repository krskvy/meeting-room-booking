import { setupServer } from 'msw/node';
import type { Booking } from '../features/bookings/model/booking';
import { createBookingHandlers, type MockScenario } from '../mocks/handlers/bookings';
import { createBookingStore } from '../mocks/store/bookingStore';

/** Tuesday, 12:00 local time. All unit and integration tests run at this moment. */
export const NOW = new Date(2030, 0, 15, 12, 0, 0);
export const YESTERDAY = '2030-01-14';
export const TODAY = '2030-01-15';
export const TOMORROW = '2030-01-16';

function createMemoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

export const server = setupServer();

/** Installs a fresh mock API that contains only the given bookings. */
export function installMockApi(bookings: Omit<Booking, 'id'>[] = [], scenario?: MockScenario) {
  const store = createBookingStore(createMemoryStorage(), () => []);
  const inserted = bookings.map((booking) => store.insert(booking));
  server.resetHandlers(...createBookingHandlers({ store, scenario }));
  return { store, bookings: inserted };
}
