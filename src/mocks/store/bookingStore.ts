import { z } from 'zod';
import {
  bookingSchema,
  type Booking,
  type BookingInput,
} from '../../features/bookings/model/booking';
import { toIsoDate } from '../../shared/utils/dateTime';

const STORAGE_KEY = 'meeting-room-booking:bookings';

const snapshotSchema = z.object({ seededOn: z.string(), bookings: z.array(bookingSchema) });

function parseSnapshot(raw: string | null) {
  try {
    return snapshotSchema.safeParse(JSON.parse(raw ?? 'null')).data;
  } catch {
    return undefined;
  }
}

/**
 * The mock server's "database". It reads the storage on every call, so tabs that share a
 * `localStorage` see each other's changes. Missing, damaged or older-than-today data is replaced with
 * fresh seed bookings.
 */
export function createBookingStore(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  createSeed: (today: string) => BookingInput[],
) {
  function save(seededOn: string, bookings: Booking[]) {
    storage.setItem(STORAGE_KEY, JSON.stringify({ seededOn, bookings }));
  }

  function load() {
    const today = toIsoDate(new Date());
    const snapshot = parseSnapshot(storage.getItem(STORAGE_KEY));
    if (snapshot?.seededOn === today) return snapshot;

    const bookings = createSeed(today).map((input) => ({ ...input, id: crypto.randomUUID() }));
    save(today, bookings);
    return { seededOn: today, bookings };
  }

  return {
    findAll: () => load().bookings,

    findById: (id: string) => load().bookings.find((booking) => booking.id === id),

    insert(input: BookingInput): Booking {
      const { seededOn, bookings } = load();
      const booking = { ...input, id: crypto.randomUUID() };
      save(seededOn, [...bookings, booking]);
      return booking;
    },

    replace(updated: Booking) {
      const { seededOn, bookings } = load();
      save(
        seededOn,
        bookings.map((booking) => (booking.id === updated.id ? updated : booking)),
      );
    },

    remove(id: string) {
      const { seededOn, bookings } = load();
      save(
        seededOn,
        bookings.filter((booking) => booking.id !== id),
      );
    },
  };
}

export type BookingStore = ReturnType<typeof createBookingStore>;
