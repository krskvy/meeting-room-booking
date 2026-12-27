import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Box, Button, IconButton, TextField } from '@mui/material';
import { useState } from 'react';
import { addDays, isIsoDate } from '../../../shared/utils/dateTime';

type Props = { date: string; today: string; onChange: (date: string) => void };

export function DateNavigation({ date, today, onChange }: Props) {
  // Browsers report '' while a date is incomplete. Keeping that value, instead of falling back to the
  // current date, lets the user finish typing.
  const [draft, setDraft] = useState<string>();

  return (
    <Box
      component="nav"
      aria-label="Date"
      sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}
    >
      <IconButton aria-label="Previous day" onClick={() => onChange(addDays(date, -1))}>
        <ChevronLeftIcon />
      </IconButton>
      <TextField
        type="date"
        size="small"
        label="Date"
        value={draft ?? date}
        onChange={({ target }) => {
          const isComplete = isIsoDate(target.value);
          setDraft(isComplete ? undefined : target.value);
          if (isComplete) onChange(target.value);
        }}
        onBlur={() => setDraft(undefined)}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <IconButton aria-label="Next day" onClick={() => onChange(addDays(date, 1))}>
        <ChevronRightIcon />
      </IconButton>
      <Button variant="outlined" onClick={() => onChange(today)} sx={{ ml: 0.5 }}>
        Today
      </Button>
    </Box>
  );
}
