import type { BookingInput } from '../../features/bookings/model/booking';
import { addDays } from '../../shared/utils/dateTime';

/** Demo bookings around the given day. The day after tomorrow is left empty on purpose. */
export function createSeedBookings(today: string): BookingInput[] {
  const yesterday = addDays(today, -1);
  const tomorrow = addDays(today, 1);
  return [
    { date: yesterday, start: '10:00', end: '11:00', title: 'Sprint retrospective' },
    { date: yesterday, start: '14:00', end: '14:30' },
    { date: today, start: '09:30', end: '10:00', title: 'Daily stand-up' },
    { date: today, start: '11:00', end: '12:30', title: 'Candidate interview' },
    { date: today, start: '14:00', end: '15:00', title: 'Design review' },
    { date: today, start: '16:30', end: '17:30' },
    { date: tomorrow, start: '09:30', end: '10:00', title: 'Daily stand-up' },
    { date: tomorrow, start: '10:00', end: '12:00', title: 'Sprint planning' },
    { date: tomorrow, start: '15:15', end: '16:00', title: 'Client call' },
  ];
}
