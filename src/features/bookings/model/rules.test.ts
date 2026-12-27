import { describe, expect, it } from 'vitest';
import type { Booking } from './booking';
import { findOverlap, findSlotViolation, isInPast, overlaps } from './rules';

const TODAY = '2030-01-15';
const TOMORROW = '2030-01-16';
const YESTERDAY = '2030-01-14';
const now = new Date(2030, 0, 15, 12, 0, 30);

const slot = (start: string, end: string, date = TOMORROW) => ({ date, start, end });
const booking = (id: string, start: string, end: string, date = TOMORROW): Booking => ({
  id,
  date,
  start,
  end,
});

describe('findSlotViolation', () => {
  it.each([
    ['a regular booking', '10:00', '11:00'],
    ['exactly 30 minutes', '10:00', '10:30'],
    ['exactly 120 minutes', '10:00', '12:00'],
    ['the start of the working day', '09:00', '10:00'],
    ['the end of the working day', '17:00', '18:00'],
  ])('accepts %s', (_, start, end) => {
    expect(findSlotViolation(slot(start, end), now)).toBeUndefined();
  });

  it.each([
    ['start equal to end', '10:00', '10:00', 'END_NOT_AFTER_START', 'end'],
    ['start later than end', '11:00', '10:00', 'END_NOT_AFTER_START', 'end'],
    ['29 minutes', '10:00', '10:29', 'TOO_SHORT', 'end'],
    ['121 minutes', '10:00', '12:01', 'TOO_LONG', 'end'],
    ['a start before 09:00', '08:59', '09:59', 'OUTSIDE_WORKING_HOURS', 'start'],
    ['an end after 18:00', '17:00', '18:01', 'OUTSIDE_WORKING_HOURS', 'end'],
    ['a booking after hours', '18:00', '19:00', 'OUTSIDE_WORKING_HOURS', 'start'],
    ['a booking around midnight', '23:30', '00:30', 'OUTSIDE_WORKING_HOURS', 'start'],
  ])('rejects %s', (_, start, end, code, field) => {
    expect(findSlotViolation(slot(start, end), now)).toMatchObject({ code, field });
  });

  it('rejects a past date', () => {
    expect(findSlotViolation(slot('15:00', '16:00', YESTERDAY), now)).toMatchObject({
      code: 'IN_PAST',
      field: 'date',
    });
  });

  it('rejects a past time today, but accepts the same time tomorrow', () => {
    expect(findSlotViolation(slot('11:59', '13:00', TODAY), now)).toMatchObject({
      code: 'IN_PAST',
      field: 'start',
    });
    expect(findSlotViolation(slot('11:59', '13:00', TOMORROW), now)).toBeUndefined();
  });

  it('accepts a booking that starts in the current minute', () => {
    expect(findSlotViolation(slot('12:00', '13:00', TODAY), now)).toBeUndefined();
  });
});

describe('isInPast', () => {
  it('changes with the local calendar day at midnight', () => {
    const nine = { date: TOMORROW, start: '09:00' };
    expect(isInPast(nine, new Date(2030, 0, 15, 23, 59))).toBe(false);
    expect(isInPast(nine, new Date(2030, 0, 16, 0, 0))).toBe(false);
    expect(isInPast(nine, new Date(2030, 0, 17, 0, 0))).toBe(true);
  });
});

describe('overlaps', () => {
  const existing = slot('10:00', '11:00');

  it.each([
    ['partially, at the beginning', '09:30', '10:30'],
    ['partially, at the end', '10:30', '11:30'],
    ['completely', '10:00', '11:00'],
    ['as the inner booking', '10:15', '10:45'],
    ['as the outer booking', '09:30', '11:30'],
  ])('detects an overlap %s', (_, start, end) => {
    expect(overlaps(slot(start, end), existing)).toBe(true);
    expect(overlaps(existing, slot(start, end))).toBe(true);
  });

  it('allows adjacent bookings', () => {
    expect(overlaps(slot('11:00', '12:00'), existing)).toBe(false);
    expect(overlaps(slot('09:00', '10:00'), existing)).toBe(false);
  });

  it('ignores bookings on other dates', () => {
    expect(overlaps(slot('10:00', '11:00', TODAY), existing)).toBe(false);
  });
});

describe('findOverlap', () => {
  const bookings = [booking('a', '10:00', '11:00'), booking('b', '11:00', '12:00')];

  it('does not report an edited booking as a conflict with itself', () => {
    expect(findOverlap(slot('10:00', '10:45'), bookings, 'a')).toBeUndefined();
  });

  it('still reports other bookings while editing', () => {
    expect(findOverlap(slot('10:30', '11:30'), bookings, 'a')?.id).toBe('b');
  });
});
