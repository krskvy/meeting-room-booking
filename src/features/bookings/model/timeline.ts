import { minutesOfDay, toIsoDate, toMinutes, toTime } from '../../../shared/utils/dateTime';
import type { Booking } from './booking';
import { DAY_END, DAY_START, findOverlap, isPastDate, MAX_DURATION, MIN_DURATION } from './rules';

export const TIME_STEP = 15;
const DEFAULT_DURATION = 60;
const SEGMENT_LENGTH = 30;

/** A continuous part of the working day; `start` and `end` are minutes since midnight. */
export type TimelineSegment = { start: number; end: number } & (
  | { kind: 'booking'; booking: Booking }
  | { kind: 'free' }
  | { kind: 'unavailable'; reason: 'past' | 'too-short' }
);

export type TimeOption = { value: string; label: string; disabled: boolean };

const byStart = (a: Booking, b: Booking) => toMinutes(a.start) - toMinutes(b.start);

/** The earliest minute that can still be booked on the date. */
function earliestStart(date: string, now: Date): number {
  if (isPastDate(date, now)) return DAY_END;
  if (date !== toIsoDate(now)) return DAY_START;
  const nextStep = Math.ceil(minutesOfDay(now) / TIME_STEP) * TIME_STEP;
  return Math.min(Math.max(nextStep, DAY_START), DAY_END);
}

/** Splits a free gap at full and half hours, so that every part can hold a booking. */
function splitFreeGap(start: number, end: number): TimelineSegment[] {
  if (end - start < MIN_DURATION) return [{ kind: 'unavailable', reason: 'too-short', start, end }];

  const segments: TimelineSegment[] = [];
  let from = start;
  for (let mark = DAY_START; mark < end; mark += SEGMENT_LENGTH) {
    if (mark - from >= MIN_DURATION && end - mark >= MIN_DURATION) {
      segments.push({ kind: 'free', start: from, end: mark });
      from = mark;
    }
  }
  segments.push({ kind: 'free', start: from, end });
  return segments;
}

/** Describes the whole working day as consecutive booked, free and unavailable segments. */
export function buildTimeline(date: string, bookings: Booking[], now: Date): TimelineSegment[] {
  const bookableFrom = earliestStart(date, now);
  const segments: TimelineSegment[] = [];

  const addGap = (start: number, end: number) => {
    const freeStart = Math.min(Math.max(start, bookableFrom), end);
    if (freeStart > start) {
      segments.push({ kind: 'unavailable', reason: 'past', start, end: freeStart });
    }
    if (end > freeStart) segments.push(...splitFreeGap(freeStart, end));
  };

  let cursor = DAY_START;
  for (const booking of bookings.toSorted(byStart)) {
    const start = toMinutes(booking.start);
    const end = toMinutes(booking.end);
    addGap(cursor, start);
    segments.push({ kind: 'booking', booking, start, end });
    cursor = end;
  }
  addGap(cursor, DAY_END);
  return segments;
}

/**
 * Picks an end for the given start: the wanted duration, shortened if the next booking or the end of
 * the day is closer, but never below the minimum duration.
 */
export function suggestEnd(
  date: string,
  start: string,
  bookings: Booking[],
  duration = DEFAULT_DURATION,
  ignoreId?: string,
): string {
  const from = toMinutes(start);
  const nextStarts = bookings
    .filter((booking) => booking.date === date && booking.id !== ignoreId)
    .map((booking) => toMinutes(booking.start))
    .filter((bookingStart) => bookingStart > from);
  const limit = Math.min(DAY_END, ...nextStarts);
  return toTime(Math.max(from + MIN_DURATION, Math.min(from + duration, limit)));
}

/** The first bookable slot of the date, or undefined if there is none. */
export function findFirstFreeSlot(date: string, bookings: Booking[], now: Date) {
  const segment = buildTimeline(date, bookings, now).find(({ kind }) => kind === 'free');
  if (!segment) return undefined;
  const start = toTime(segment.start);
  return { start, end: suggestEnd(date, start, bookings) };
}

/** Keeps a selected time that is not on the 15-minute grid selectable. */
function timesBetween(from: number, to: number, selected: string): number[] {
  const times = new Set(selected ? [toMinutes(selected)] : []);
  for (let time = from; time <= to; time += TIME_STEP) times.add(time);
  return [...times].sort((a, b) => a - b);
}

type OptionContext = { date: string; bookings: Booking[]; now: Date; ignoreId?: string };

export function getStartOptions(selected: string, context: OptionContext): TimeOption[] {
  const { date, bookings, now, ignoreId } = context;
  const bookableFrom = earliestStart(date, now);

  return timesBetween(DAY_START, DAY_END - MIN_DURATION, selected).map((time) => {
    const value = toTime(time);
    const isFreeFor = (minutes: number) =>
      !findOverlap({ date, start: value, end: toTime(time + minutes) }, bookings, ignoreId);

    let reason = '';
    if (time < bookableFrom && value !== selected) reason = 'past';
    else if (!isFreeFor(1)) reason = 'booked';
    else if (!isFreeFor(MIN_DURATION)) reason = 'less than 30 min free';

    return { value, label: reason ? `${value} – ${reason}` : value, disabled: reason !== '' };
  });
}

export function getEndOptions(
  start: string,
  selected: string,
  { date, bookings, ignoreId }: OptionContext,
): TimeOption[] {
  if (!start) return [];
  const from = toMinutes(start);
  const last = Math.min(from + MAX_DURATION, DAY_END);
  const conflictsUntil = (time: number) =>
    Boolean(findOverlap({ date, start, end: toTime(time) }, bookings, ignoreId));
  // If the start itself is taken, every end conflicts. The start field already reports that.
  const isStartBooked = conflictsUntil(from + 1);

  return timesBetween(from + MIN_DURATION, last, selected).map((time) => {
    const value = toTime(time);
    const isBooked = time > from && !isStartBooked && conflictsUntil(time);
    const label = `${value} (${time - from} min)`;
    return { value, label: isBooked ? `${label} – booked` : label, disabled: isBooked };
  });
}
