import { describe, expect, it } from 'vitest';
import { toTime } from '../../../shared/utils/dateTime';
import type { Booking } from './booking';
import {
  buildTimeline,
  findFirstFreeSlot,
  getEndOptions,
  getStartOptions,
  suggestEnd,
} from './timeline';

const TODAY = '2030-01-15';
const TOMORROW = '2030-01-16';
const now = new Date(2030, 0, 15, 12, 7);

const booking = (start: string, end: string, date = TOMORROW): Booking => ({
  id: start,
  date,
  start,
  end,
});

const summary = (date: string, bookings: Booking[], at = now) =>
  buildTimeline(date, bookings, at).map(
    (segment) => `${toTime(segment.start)}-${toTime(segment.end)} ${segment.kind}`,
  );

describe('buildTimeline', () => {
  it('offers eighteen half-hour slots on an empty future day', () => {
    const segments = summary(TOMORROW, []);
    expect(segments).toHaveLength(18);
    expect(segments[0]).toBe('09:00-09:30 free');
    expect(segments[17]).toBe('17:30-18:00 free');
  });

  it('covers the day without gaps and offers only slots of at least 30 minutes', () => {
    const segments = summary(TOMORROW, [booking('16:00', '18:00'), booking('10:15', '15:15')]);
    expect(segments).toEqual([
      '09:00-09:30 free',
      '09:30-10:15 free',
      '10:15-15:15 booking',
      '15:15-16:00 free',
      '16:00-18:00 booking',
    ]);
  });

  it('marks a gap shorter than 30 minutes as unavailable', () => {
    const segments = buildTimeline(
      TOMORROW,
      [booking('09:00', '11:00'), booking('11:15', '13:00')],
      now,
    );
    expect(segments[1]).toEqual({
      kind: 'unavailable',
      reason: 'too-short',
      start: 660,
      end: 675,
    });
  });

  it('marks the elapsed part of today as past', () => {
    expect(summary(TODAY, []).slice(0, 3)).toEqual([
      '09:00-12:15 unavailable',
      '12:15-13:00 free',
      '13:00-13:30 free',
    ]);
  });

  it('offers nothing on past dates or after working hours', () => {
    expect(summary('2030-01-14', [])).toEqual(['09:00-18:00 unavailable']);
    expect(summary(TODAY, [], new Date(2030, 0, 15, 20, 0))).toEqual(['09:00-18:00 unavailable']);
  });
});

describe('suggestions', () => {
  it('suggests an hour, or less if the next booking is closer', () => {
    expect(suggestEnd(TOMORROW, '10:00', [])).toBe('11:00');
    expect(suggestEnd(TOMORROW, '10:00', [booking('10:45', '12:00')])).toBe('10:45');
    expect(suggestEnd(TOMORROW, '17:30', [], 120)).toBe('18:00');
  });

  it('finds the first free slot', () => {
    expect(findFirstFreeSlot(TODAY, [], now)).toEqual({ start: '12:15', end: '13:15' });
    expect(findFirstFreeSlot('2030-01-14', [], now)).toBeUndefined();
  });
});

describe('time options', () => {
  const context = { date: TOMORROW, bookings: [booking('10:00', '11:00')], now };
  const find = (options: { value: string }[], value: string) =>
    options.find((option) => option.value === value);

  it('explains why a start time is disabled', () => {
    const options = getStartOptions('', context);
    expect(find(options, '09:30')).toEqual({ value: '09:30', label: '09:30', disabled: false });
    expect(find(options, '09:45')).toMatchObject({ label: '09:45 – less than 30 min free' });
    expect(find(options, '10:00')).toMatchObject({ label: '10:00 – booked', disabled: true });
    expect(find(options, '11:00')).toMatchObject({ disabled: false });
    expect(find(getStartOptions('', { ...context, date: TODAY }), '12:00')).toMatchObject({
      label: '12:00 – past',
      disabled: true,
    });
  });

  it('limits end times to 30–120 minutes and to working hours', () => {
    const values = getEndOptions('11:00', '', context).map(({ value }) => value);
    expect(values[0]).toBe('11:30');
    expect(values.at(-1)).toBe('13:00');
    expect(getEndOptions('17:30', '', context).map(({ value }) => value)).toEqual(['18:00']);
  });

  it('disables end times that run into the next booking', () => {
    const options = getEndOptions('09:30', '', context);
    expect(find(options, '10:00')).toMatchObject({ disabled: false });
    expect(find(options, '10:15')).toMatchObject({ disabled: true });
    // The start is the problem here, so the end options carry no extra warning.
    expect(getEndOptions('10:15', '', context).some(({ disabled }) => disabled)).toBe(false);
  });

  it('keeps a selected time that is not on the 15-minute grid', () => {
    expect(find(getStartOptions('13:05', context), '13:05')).toMatchObject({ disabled: false });
  });
});
