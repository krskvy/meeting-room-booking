import AddIcon from '@mui/icons-material/Add';
import { Alert, Box, Button, Paper, Skeleton, Snackbar, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { formatLongDate, toIsoDate } from '../../../shared/utils/dateTime';
import { useNow } from '../../../shared/utils/useNow';
import { useBookings } from '../hooks/useBookings';
import type { Booking } from '../model/booking';
import type { BookingFormValues } from '../model/bookingForm';
import { isPastDate } from '../model/rules';
import { findFirstFreeSlot, suggestEnd } from '../model/timeline';
import { BookingFormDialog } from './BookingFormDialog';
import { DateNavigation } from './DateNavigation';
import { DeleteBookingDialog } from './DeleteBookingDialog';
import { Timeline } from './Timeline';

type OpenDialog =
  | { kind: 'form'; booking?: Booking; initialValues: BookingFormValues }
  | { kind: 'delete'; booking: Booking };

export function BookingsPage() {
  const now = useNow();
  const today = toIsoDate(now);
  const [date, setDate] = useState(today);
  const [dialog, setDialog] = useState<OpenDialog>();
  const [success, setSuccess] = useState({ isOpen: false, message: '' });
  const { data: bookings, isError, isFetching, refetch } = useBookings(date);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const hadDialog = useRef(false);
  const isPast = isPastDate(date, now);
  const firstFreeSlot = bookings && findFirstFreeSlot(date, bookings, now);

  // The dialog returns focus to the button that opened it. If that button is gone, because its slot
  // was booked or its booking deleted, continue from the heading instead of the top of the page.
  useEffect(() => {
    if (!dialog && hadDialog.current && document.activeElement === document.body) {
      headingRef.current?.focus();
    }
    hadDialog.current = Boolean(dialog);
  }, [dialog]);

  function openCreateForm(slot = { start: '', end: '' }) {
    setDialog({ kind: 'form', initialValues: { date, ...slot, title: '' } });
  }

  function openEditForm(booking: Booking) {
    const { date, start, end, title = '' } = booking;
    setDialog({ kind: 'form', booking, initialValues: { date, start, end, title } });
  }

  function finish(message: string) {
    setDialog(undefined);
    setSuccess({ isOpen: true, message });
  }

  return (
    <>
      <Box
        sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 2, mb: 2.5 }}
      >
        <DateNavigation date={date} today={today} onChange={setDate} />
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          disabled={isPast || !bookings}
          onClick={() => openCreateForm(firstFreeSlot)}
          sx={{ width: { xs: 1, sm: 'auto' } }}
        >
          New booking
        </Button>
      </Box>

      <Paper variant="outlined" component="section" sx={{ p: { xs: 2, sm: 3 } }}>
        <Box aria-live="polite" sx={{ mb: 2.5 }}>
          <Typography variant="h2" ref={headingRef} tabIndex={-1} sx={{ outline: 'none' }}>
            {formatLongDate(date)}
          </Typography>
          <Typography variant="body2" sx={{ mt: 0.5, color: 'text.secondary' }}>
            {describeDay({
              count: bookings?.length,
              isPast,
              isToday: date === today,
              hasFreeTime: Boolean(firstFreeSlot),
            })}
          </Typography>
        </Box>

        {isError && (
          <Alert
            severity={bookings ? 'warning' : 'error'}
            sx={{ mb: 2 }}
            action={
              <Button color="inherit" size="small" loading={isFetching} onClick={() => refetch()}>
                Try again
              </Button>
            }
          >
            {bookings
              ? 'Bookings could not be updated. This list may be out of date.'
              : 'Bookings could not be loaded.'}
          </Alert>
        )}

        {bookings ? (
          <Timeline
            date={date}
            bookings={bookings}
            now={now}
            onSelectSlot={(start) =>
              openCreateForm({ start, end: suggestEnd(date, start, bookings) })
            }
            onEdit={openEditForm}
            onDelete={(booking) => setDialog({ kind: 'delete', booking })}
          />
        ) : (
          !isError && (
            <Box role="status" aria-label="Loading bookings">
              {Array.from({ length: 6 }, (_, index) => (
                <Skeleton key={index} variant="rounded" height={64} sx={{ mb: 1 }} />
              ))}
            </Box>
          )
        )}
      </Paper>

      {dialog?.kind === 'form' && (
        <BookingFormDialog
          booking={dialog.booking}
          initialValues={dialog.initialValues}
          now={now}
          onClose={() => setDialog(undefined)}
          onSaved={(saved) => {
            setDate(saved.date);
            finish(
              `${dialog.booking ? 'Booking updated' : 'Room booked'}: ${saved.start}–${saved.end}.`,
            );
          }}
        />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteBookingDialog
          booking={dialog.booking}
          onClose={() => setDialog(undefined)}
          onDeleted={() => finish('Booking deleted.')}
        />
      )}

      <Snackbar
        open={success.isOpen}
        autoHideDuration={5000}
        onClose={(_, reason) => reason !== 'clickaway' && setSuccess({ ...success, isOpen: false })}
      >
        <Alert severity="success" variant="filled" role="status">
          {success.message}
        </Alert>
      </Snackbar>
    </>
  );
}

function describeDay(day: {
  count?: number;
  isPast: boolean;
  isToday: boolean;
  hasFreeTime: boolean;
}): string {
  const { count, isPast, isToday, hasFreeTime } = day;
  const prefix = isToday ? 'Today. ' : '';
  if (count === undefined) return prefix;
  if (isPast) {
    return count > 0
      ? 'This day has passed, so its bookings are read-only.'
      : 'This day has passed. There were no bookings.';
  }
  const summary = count === 0 ? 'No bookings yet.' : `${count} booking${count === 1 ? '' : 's'}.`;
  const hint = hasFreeTime
    ? 'Choose an available time to book the room.'
    : 'No time left to book on this day.';
  return `${prefix}${summary} ${hint}`;
}
