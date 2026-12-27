/**
 * Calendar dates are `YYYY-MM-DD` strings and times are `HH:mm` strings, both in the browser's local
 * time zone. They are never converted to UTC.
 */

const pad = (value: number, length = 2) => String(value).padStart(length, '0');

export function toMinutes(time: string): number {
  const [hours = NaN, minutes = NaN] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function toTime(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function toIsoDate(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function minutesOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

function toLocalDate(isoDate: string): Date {
  const [year = NaN, month = NaN, day = NaN] = isoDate.split('-').map(Number);
  // Noon keeps the calendar day stable around daylight-saving changes.
  const date = new Date(2000, 0, 1, 12);
  // Unlike the Date constructor, setFullYear does not map years 0–99 to 1900–1999.
  date.setFullYear(year, month - 1, day);
  return date;
}

export function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && toIsoDate(toLocalDate(value)) === value;
}

export function addDays(isoDate: string, days: number): string {
  const date = toLocalDate(isoDate);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

export function formatLongDate(isoDate: string): string {
  return toLocalDate(isoDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
