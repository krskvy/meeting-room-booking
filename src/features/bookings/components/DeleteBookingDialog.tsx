import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import { formatLongDate } from '../../../shared/utils/dateTime';
import { hasStatus } from '../api/ApiError';
import { useDeleteBooking } from '../hooks/useBookings';
import type { Booking } from '../model/booking';

type Props = { booking: Booking; onClose: () => void; onDeleted: () => void };

export function DeleteBookingDialog({ booking, onClose, onDeleted }: Props) {
  const remove = useDeleteBooking();
  const isGone = hasStatus(remove.error, 404);

  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      role="alertdialog"
      aria-describedby="delete-booking-description"
      onClose={() => {
        if (!remove.isPending) onClose();
      }}
    >
      <DialogTitle>Delete this booking?</DialogTitle>
      <DialogContent>
        <DialogContentText id="delete-booking-description">
          {booking.title ? `“${booking.title}”, ` : ''}
          {formatLongDate(booking.date)}, {booking.start}–{booking.end}. The time becomes available
          to everyone and this cannot be undone.
        </DialogContentText>
        {remove.error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {isGone
              ? 'This booking has already been deleted.'
              : `The booking was not deleted. ${remove.error.message}`}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} disabled={remove.isPending}>
          {isGone ? 'Close' : 'Keep booking'}
        </Button>
        {!isGone && (
          <Button
            color="error"
            variant="contained"
            loading={remove.isPending}
            onClick={() => remove.mutate(booking.id, { onSuccess: onDeleted })}
          >
            Delete
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
