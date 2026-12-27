import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import EditIcon from '@mui/icons-material/EditOutlined';
import { Box, ButtonBase, IconButton, Typography } from '@mui/material';
import { minutesOfDay, toIsoDate, toTime } from '../../../shared/utils/dateTime';
import type { Booking } from '../model/booking';
import { DAY_END, DAY_START, isInPast } from '../model/rules';
import { buildTimeline, type TimelineSegment } from '../model/timeline';

const PIXELS_PER_MINUTE = 1.4;
const HOURS = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START + i * 60);

const toOffset = (minutes: number) => (minutes - DAY_START) * PIXELS_PER_MINUTE;
const formatRange = (start: number, end: number) => `${toTime(start)}–${toTime(end)}`;

type Actions = {
  onSelectSlot: (start: string) => void;
  onEdit: (booking: Booking) => void;
  onDelete: (booking: Booking) => void;
};

type Props = Actions & { date: string; bookings: Booking[]; now: Date };

export function Timeline({ date, bookings, now, ...actions }: Props) {
  const currentMinute = minutesOfDay(now);
  const showsNow = date === toIsoDate(now) && currentMinute >= DAY_START && currentMinute < DAY_END;

  return (
    <Box sx={{ position: 'relative', height: toOffset(DAY_END), my: 1 }}>
      {HOURS.map((hour) => (
        <Box
          key={hour}
          aria-hidden
          sx={{
            position: 'absolute',
            insetInline: 0,
            top: toOffset(hour),
            display: 'flex',
            alignItems: 'center',
            height: 0,
          }}
        >
          <Typography variant="caption" sx={{ width: 48, flexShrink: 0, color: 'text.secondary' }}>
            {toTime(hour)}
          </Typography>
          <Box sx={{ flexGrow: 1, borderTop: 1, borderColor: 'divider' }} />
        </Box>
      ))}

      <Box
        component="ol"
        aria-label="Schedule"
        sx={{ position: 'absolute', inset: 0, left: 52, listStyle: 'none', m: 0, p: 0 }}
      >
        {buildTimeline(date, bookings, now).map((segment) => (
          <Box
            component="li"
            key={segment.start}
            sx={{
              position: 'absolute',
              insetInline: 0,
              top: toOffset(segment.start) + 1.5,
              height: (segment.end - segment.start) * PIXELS_PER_MINUTE - 3,
            }}
          >
            <Segment segment={segment} now={now} {...actions} />
          </Box>
        ))}
      </Box>

      {showsNow && (
        // A marker in the gutter; a line across the day would strike through the slot labels.
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            left: 40,
            top: toOffset(currentMinute) - 5,
            borderBlock: '5px solid transparent',
            borderLeft: '8px solid',
            borderLeftColor: 'primary.main',
          }}
        />
      )}
    </Box>
  );
}

function Segment({
  segment,
  now,
  onSelectSlot,
  onEdit,
  onDelete,
}: Actions & { segment: TimelineSegment; now: Date }) {
  const range = formatRange(segment.start, segment.end);

  if (segment.kind === 'free') {
    return (
      <ButtonBase
        onClick={() => onSelectSlot(toTime(segment.start))}
        sx={{
          width: 1,
          height: 1,
          px: 1.5,
          gap: 1,
          justifyContent: 'flex-start',
          borderRadius: 1,
          color: 'text.secondary',
          typography: 'body2',
          '&:hover': { bgcolor: 'action.hover', color: 'primary.main' },
        }}
      >
        <AddIcon fontSize="small" />
        <span>{range}</span>
        <span>Available</span>
      </ButtonBase>
    );
  }

  if (segment.kind === 'unavailable') {
    return (
      <Box
        sx={{
          height: 1,
          px: 1.5,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          borderRadius: 1,
          color: 'text.secondary',
          typography: 'caption',
          background: 'repeating-linear-gradient(135deg, #f1f3f6 0 6px, #f8f9fb 6px 12px)',
        }}
      >
        <span>{range}</span>
        <span>{segment.reason === 'past' ? 'Past' : 'Too short to book'}</span>
      </Box>
    );
  }

  const { booking } = segment;
  const hasStarted = isInPast(booking, now);
  const hasEnded = isInPast({ date: booking.date, start: booking.end }, now);
  const name = `${booking.title ?? 'untitled booking'}, ${range}`;

  return (
    <Box
      sx={{
        height: 1,
        pl: 1.5,
        pr: 0.5,
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        borderRadius: 1,
        borderLeft: 4,
        borderColor: hasStarted ? 'text.secondary' : 'primary.main',
        bgcolor: hasStarted ? '#e6e9ef' : '#dfe8fc',
      }}
    >
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: 14, lineHeight: '18px', fontWeight: 600 }}>
          {booking.title ?? 'Untitled booking'}
        </Typography>
        <Typography noWrap sx={{ fontSize: 12, lineHeight: '16px' }}>
          {range} · {hasEnded ? 'Ended' : hasStarted ? 'In progress' : 'Booked'}
        </Typography>
      </Box>
      {!hasStarted && (
        <Box sx={{ flexShrink: 0 }}>
          <IconButton size="small" aria-label={`Edit ${name}`} onClick={() => onEdit(booking)}>
            <EditIcon fontSize="small" />
          </IconButton>
          <IconButton size="small" aria-label={`Delete ${name}`} onClick={() => onDelete(booking)}>
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        </Box>
      )}
    </Box>
  );
}
