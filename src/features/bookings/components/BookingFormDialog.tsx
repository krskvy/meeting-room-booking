import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  type TextFieldProps,
} from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useController, useForm, useWatch, type Control } from 'react-hook-form';
import { toIsoDate, toMinutes } from '../../../shared/utils/dateTime';
import { hasStatus } from '../api/ApiError';
import { bookingsKey, useBookings, useSaveBooking } from '../hooks/useBookings';
import type { Booking } from '../model/booking';
import { createBookingFormSchema, type BookingFormValues } from '../model/bookingForm';
import { getEndOptions, getStartOptions, suggestEnd, type TimeOption } from '../model/timeline';

type FieldProps = {
  control: Control<BookingFormValues>;
  name: keyof BookingFormValues;
  onValueChange?: (value: string) => void;
} & Omit<TextFieldProps, 'name' | 'onChange'>;

const SLOT_FIELDS = ['date', 'start', 'end'] as const;

/** A labelled input connected to the form, with its validation message. */
function FormField({ control, name, onValueChange, helperText, ...props }: FieldProps) {
  const { field, fieldState } = useController({
    control,
    name,
    // The slot rules involve all three fields, so changing one re-validates the others.
    rules: { deps: name === 'title' ? [] : [...SLOT_FIELDS] },
  });
  return (
    <TextField
      fullWidth
      {...props}
      name={name}
      value={field.value}
      onBlur={field.onBlur}
      onChange={(event) => {
        field.onChange(event.target.value);
        onValueChange?.(event.target.value);
      }}
      inputRef={field.ref}
      error={fieldState.invalid}
      helperText={fieldState.error?.message ?? helperText}
    />
  );
}

const nativeSelect = { select: { native: true }, inputLabel: { shrink: true } } as const;

function renderOptions(options: TimeOption[]) {
  return [
    <option key="" value="" disabled>
      Select
    </option>,
    ...options.map(({ value, label, disabled }) => (
      <option key={value} value={value} disabled={disabled}>
        {label}
      </option>
    )),
  ];
}

type Props = {
  /** The booking to edit; omit it to create a new one. */
  booking?: Booking;
  initialValues: BookingFormValues;
  now: Date;
  onClose: () => void;
  onSaved: (booking: Booking) => void;
};

export function BookingFormDialog({ booking, initialValues, now, onClose, onSaved }: Props) {
  const queryClient = useQueryClient();
  const save = useSaveBooking();
  const errorRef = useRef<HTMLDivElement>(null);
  const isSmallScreen = useMediaQuery('(max-width: 599.95px)');

  const { control, handleSubmit, setValue, getValues, trigger, formState } =
    useForm<BookingFormValues>({
      defaultValues: initialValues,
      mode: 'onChange',
      resolver: zodResolver(
        createBookingFormSchema({
          getBookings: (date) => queryClient.getQueryData<Booking[]>(bookingsKey(date)) ?? [],
          ignoreId: booking?.id,
        }),
      ),
    });
  const { isSubmitting } = formState;

  const [date, start, end] = useWatch({ control, name: SLOT_FIELDS });
  const { data: dayBookings, isError: isDayError } = useBookings(date);
  const bookings = dayBookings ?? [];
  const otherBookings = bookings.filter(({ id }) => id !== booking?.id);
  const optionContext = { date, bookings, now, ignoreId: booking?.id };

  // Availability arrives after a date change and changes after a conflict. Check the chosen time again.
  useEffect(() => {
    if (dayBookings && getValues('start') && getValues('end')) void trigger([...SLOT_FIELDS]);
  }, [dayBookings, getValues, trigger]);

  useEffect(() => {
    if (save.error) errorRef.current?.focus();
  }, [save.error]);

  function handleStartChange(newStart: string) {
    const duration = start && end ? toMinutes(end) - toMinutes(start) : undefined;
    const newEnd = suggestEnd(date, newStart, bookings, duration, booking?.id);
    setValue('end', newEnd, { shouldDirty: true, shouldValidate: true });
    save.reset();
  }

  const submit = handleSubmit(async (values) => {
    try {
      onSaved(await save.mutateAsync({ id: booking?.id, input: values }));
    } catch {
      // The dialog stays open with all values and shows `save.error`.
    }
  });

  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      fullScreen={isSmallScreen}
      onClose={(_, reason) => {
        // A stray click outside must not discard what the user has entered.
        if (reason !== 'backdropClick' && !isSubmitting) onClose();
      }}
    >
      <Box
        component="form"
        noValidate
        onSubmit={submit}
        sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, flexGrow: 1 }}
      >
        <DialogTitle>{booking ? 'Edit booking' : 'New booking'}</DialogTitle>
        <DialogContent>
          {save.error && (
            <Box ref={errorRef} tabIndex={-1} sx={{ mb: 2, outline: 'none' }}>
              {hasStatus(save.error, 409) ? (
                <Alert severity="warning">
                  <AlertTitle>Someone else has just booked this time</AlertTitle>
                  Your booking was not saved. Everything you entered is still here: choose another
                  time and save again.{' '}
                  {isDayError
                    ? 'The list of bookings could not be updated.'
                    : 'The list of bookings is up to date.'}
                </Alert>
              ) : (
                <Alert severity="error">
                  <AlertTitle>The booking was not saved</AlertTitle>
                  {save.error.message}{' '}
                  {!hasStatus(save.error, 404) &&
                    'Everything you entered is still here, so you can try again.'}
                </Alert>
              )}
            </Box>
          )}

          <Stack spacing={2.5} sx={{ pt: 1 }}>
            <FormField
              control={control}
              name="date"
              label="Date"
              type="date"
              onValueChange={() => save.reset()}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: toIsoDate(now) } }}
            />
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <FormField
                control={control}
                name="start"
                label="Start"
                select
                onValueChange={handleStartChange}
                slotProps={nativeSelect}
              >
                {renderOptions(getStartOptions(start, optionContext))}
              </FormField>
              <FormField
                control={control}
                name="end"
                label="End"
                select
                onValueChange={() => save.reset()}
                slotProps={nativeSelect}
              >
                {renderOptions(getEndOptions(start, end, optionContext))}
              </FormField>
            </Box>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {otherBookings.length > 0
                ? `Already booked: ${otherBookings.map((b) => `${b.start}–${b.end}`).join(', ')}`
                : 'Bookings last from 30 minutes to 2 hours.'}
            </Typography>
            <FormField control={control} name="title" label="Title (optional)" />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" loading={isSubmitting}>
            {booking ? 'Save changes' : 'Book room'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
