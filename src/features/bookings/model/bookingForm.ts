import { z } from 'zod';
import { isoDateSchema, titleSchema, type Booking } from './booking';
import { findOverlap, findSlotViolation } from './rules';

type Context = {
  /** Returns the latest known bookings of a date. */
  getBookings: (date: string) => Booking[];
  /** The booking being edited; it cannot conflict with itself. */
  ignoreId?: string;
};

export function createBookingFormSchema({ getBookings, ignoreId }: Context) {
  return z
    .object({
      date: isoDateSchema,
      start: z.string().min(1, 'Choose a start time.'),
      end: z.string().min(1, 'Choose an end time.'),
      title: titleSchema,
    })
    .superRefine((values, context) => {
      if (!values.date || !values.start || !values.end) return;

      const violation = findSlotViolation(values, new Date());
      if (violation) {
        context.addIssue({ code: 'custom', path: [violation.field], message: violation.message });
        return;
      }

      const existing = findOverlap(values, getBookings(values.date), ignoreId);
      if (existing) {
        context.addIssue({
          code: 'custom',
          path: ['start'],
          message: `Already booked ${existing.start}–${existing.end}. Choose another time.`,
        });
      }
    });
}

export type BookingFormValues = z.infer<ReturnType<typeof createBookingFormSchema>>;
