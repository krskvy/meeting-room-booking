import { minutesOfDay, toIsoDate, toMinutes } from '../../../shared/utils/dateTime';
import type { Booking, BookingSlot } from './booking';

export const DAY_START = 9 * 60;
export const DAY_END = 18 * 60;
export const MIN_DURATION = 30;
export const MAX_DURATION = 120;

export type RuleViolation = {
  code:
    | 'IN_PAST'
    | 'OUTSIDE_WORKING_HOURS'
    | 'END_NOT_AFTER_START'
    | 'TOO_SHORT'
    | 'TOO_LONG'
    | 'OVERLAP';
  field: 'date' | 'start' | 'end';
  message: string;
};

export function isPastDate(date: string, now: Date): boolean {
  return date < toIsoDate(now);
}

/** True when `start` is earlier than the current local minute. */
export function isInPast({ date, start }: Pick<BookingSlot, 'date' | 'start'>, now: Date): boolean {
  const today = toIsoDate(now);
  return date < today || (date === today && toMinutes(start) < minutesOfDay(now));
}

/** Checks every rule that depends only on the slot itself and the current time. */
export function findSlotViolation(slot: BookingSlot, now: Date): RuleViolation | undefined {
  const start = toMinutes(slot.start);
  const end = toMinutes(slot.end);

  if (isPastDate(slot.date, now)) {
    return { code: 'IN_PAST', field: 'date', message: 'Choose today or a later date.' };
  }
  if (start < DAY_START || start >= DAY_END) {
    return {
      code: 'OUTSIDE_WORKING_HOURS',
      field: 'start',
      message: 'Start must be within working hours, 09:00–18:00.',
    };
  }
  if (end <= start) {
    return { code: 'END_NOT_AFTER_START', field: 'end', message: 'End must be later than start.' };
  }
  if (end > DAY_END) {
    return {
      code: 'OUTSIDE_WORKING_HOURS',
      field: 'end',
      message: 'End must be within working hours, 09:00–18:00.',
    };
  }
  if (end - start < MIN_DURATION) {
    return {
      code: 'TOO_SHORT',
      field: 'end',
      message: `A booking must last at least ${MIN_DURATION} minutes.`,
    };
  }
  if (end - start > MAX_DURATION) {
    return {
      code: 'TOO_LONG',
      field: 'end',
      message: `A booking can last at most ${MAX_DURATION} minutes.`,
    };
  }
  if (isInPast(slot, now)) {
    return { code: 'IN_PAST', field: 'start', message: 'This start time has already passed.' };
  }
  return undefined;
}

export function overlaps(first: BookingSlot, second: BookingSlot): boolean {
  return (
    first.date === second.date &&
    toMinutes(first.start) < toMinutes(second.end) &&
    toMinutes(first.end) > toMinutes(second.start)
  );
}

/** Returns the first booking that overlaps the slot. Pass `ignoreId` when editing a booking. */
export function findOverlap(
  slot: BookingSlot,
  bookings: Booking[],
  ignoreId?: string,
): Booking | undefined {
  return bookings.find((booking) => booking.id !== ignoreId && overlaps(slot, booking));
}
