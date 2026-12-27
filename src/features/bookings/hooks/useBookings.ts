import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isIsoDate } from '../../../shared/utils/dateTime';
import { hasStatus } from '../api/ApiError';
import { createBooking, deleteBooking, getBookings, updateBooking } from '../api/bookingsApi';
import type { BookingInput } from '../model/booking';

const ALL_BOOKINGS = ['bookings'];
export const bookingsKey = (date: string) => [...ALL_BOOKINGS, date];

export function useBookings(date: string) {
  return useQuery({
    queryKey: bookingsKey(date),
    queryFn: ({ signal }) => getBookings(date, signal),
    enabled: isIsoDate(date),
  });
}

/**
 * Returning the refetch promise keeps the mutation pending until the list is up to date, so a dialog
 * never closes over (or reports a conflict against) outdated availability.
 */
function useRefreshingCallbacks() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ALL_BOOKINGS });

  return {
    onSuccess: refresh,
    // Both statuses mean that the list on the screen is outdated.
    onError: (error: Error) =>
      hasStatus(error, 409) || hasStatus(error, 404) ? refresh() : undefined,
  };
}

export function useSaveBooking() {
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: BookingInput }) =>
      id ? updateBooking(id, input) : createBooking(input),
    ...useRefreshingCallbacks(),
  });
}

export function useDeleteBooking() {
  return useMutation({ mutationFn: deleteBooking, ...useRefreshingCallbacks() });
}
