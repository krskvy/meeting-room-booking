import { z } from 'zod';
import { bookingSchema, type Booking, type BookingInput } from '../model/booking';
import { ApiError } from './ApiError';

const BASE_PATH = '/api/bookings';

const errorBodySchema = z.object({ message: z.string() });

async function request(path: string, init?: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(new URL(path, window.location.origin), init);
  } catch (error) {
    // Cancellation is not a failure; TanStack Query handles it.
    if (init?.signal?.aborted) throw error;
    throw new ApiError(0, 'The server could not be reached.');
  }
  if (!response.ok) {
    const body = errorBodySchema.safeParse(await response.json().catch(() => undefined));
    throw new ApiError(response.status, body.data?.message ?? 'The request failed.');
  }
  return response;
}

async function parseBody<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  const body = schema.safeParse(await response.json().catch(() => undefined));
  if (!body.success) throw new ApiError(response.status, 'The server sent an unexpected response.');
  return body.data;
}

const sendJson = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export async function getBookings(date: string, signal?: AbortSignal): Promise<Booking[]> {
  const response = await request(`${BASE_PATH}?date=${encodeURIComponent(date)}`, { signal });
  return parseBody(response, z.array(bookingSchema));
}

export async function createBooking(input: BookingInput): Promise<Booking> {
  const response = await request(BASE_PATH, sendJson('POST', input));
  return parseBody(response, bookingSchema);
}

export async function updateBooking(id: string, input: Partial<BookingInput>): Promise<Booking> {
  const path = `${BASE_PATH}/${encodeURIComponent(id)}`;
  const response = await request(path, sendJson('PATCH', input));
  return parseBody(response, bookingSchema);
}

export async function deleteBooking(id: string): Promise<void> {
  await request(`${BASE_PATH}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
