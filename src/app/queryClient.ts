import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../features/bookings/api/ApiError';

/** Client errors (4xx) will not go away by repeating the request. */
const isTemporary = (error: unknown) =>
  error instanceof ApiError && (error.status === 0 || error.status >= 500);

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failureCount, error) => failureCount < 1 && isTemporary(error),
        // Report an unreachable server as an error instead of pausing silently while offline.
        networkMode: 'always',
      },
      mutations: { networkMode: 'always' },
    },
  });
}
