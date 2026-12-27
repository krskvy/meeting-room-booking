import { describe, expect, it } from 'vitest';
import { addDays, isIsoDate, minutesOfDay, toIsoDate, toMinutes, toTime } from './dateTime';

describe('time conversion', () => {
  it.each([
    ['00:00', 0],
    ['09:05', 545],
    ['23:59', 1439],
  ])('converts %s to %i minutes and back', (time, minutes) => {
    expect(toMinutes(time)).toBe(minutes);
    expect(toTime(minutes)).toBe(time);
  });
});

describe('calendar dates', () => {
  it('uses the local calendar day just before and at midnight', () => {
    expect(toIsoDate(new Date(2030, 0, 15, 23, 59, 59))).toBe('2030-01-15');
    expect(toIsoDate(new Date(2030, 0, 16, 0, 0, 0))).toBe('2030-01-16');
    expect(minutesOfDay(new Date(2030, 0, 16, 0, 0, 0))).toBe(0);
  });

  it.each([
    ['2030-01-31', 1, '2030-02-01'],
    ['2030-01-01', -1, '2029-12-31'],
    ['2028-02-28', 1, '2028-02-29'],
    // Daylight-saving changes in Europe and the US
    ['2030-03-30', 2, '2030-04-01'],
    ['2030-03-09', 2, '2030-03-11'],
    ['2030-10-26', 2, '2030-10-28'],
  ])('adds days: %s %i → %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });

  it('accepts only real dates in the ISO format', () => {
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('0020-01-01')).toBe(true);
    expect(isIsoDate('2030-02-29')).toBe(false);
    expect(isIsoDate('2030-13-01')).toBe(false);
    expect(isIsoDate('15.01.2030')).toBe(false);
    expect(isIsoDate('')).toBe(false);
  });
});
