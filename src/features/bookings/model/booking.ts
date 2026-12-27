import { z } from 'zod';
import { isIsoDate } from '../../../shared/utils/dateTime';

export const TITLE_MAX_LENGTH = 100;

export const isoDateSchema = z.string().refine(isIsoDate, 'Enter a valid date.');
export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a valid time.');
export const titleSchema = z
  .string()
  .trim()
  .max(TITLE_MAX_LENGTH, `Use at most ${TITLE_MAX_LENGTH} characters.`);

export const bookingInputSchema = z.object({
  date: isoDateSchema,
  start: timeSchema,
  end: timeSchema,
  title: titleSchema.optional(),
});

export const bookingSchema = bookingInputSchema.extend({ id: z.string() });

export type BookingInput = z.infer<typeof bookingInputSchema>;
export type Booking = z.infer<typeof bookingSchema>;
export type BookingSlot = Pick<Booking, 'date' | 'start' | 'end'>;
