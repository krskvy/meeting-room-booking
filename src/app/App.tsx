import { Alert, Box, Container, CssBaseline, ThemeProvider, Typography } from '@mui/material';
import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { BookingsPage } from '../features/bookings/components/BookingsPage';
import { createQueryClient } from './queryClient';
import { theme } from './theme';

type Props = { demoNotice?: string };

export function App({ demoNotice }: Props) {
  const [queryClient] = useState(createQueryClient);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <Box
          component="header"
          sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}
        >
          <Container
            maxWidth="md"
            sx={{ py: 1.5, display: 'flex', justifyContent: 'space-between', gap: 2 }}
          >
            <Typography variant="h1">Meeting room</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Open 09:00–18:00
            </Typography>
          </Container>
        </Box>
        <Container component="main" maxWidth="md" sx={{ py: { xs: 2, sm: 3 } }}>
          {demoNotice && (
            <Alert severity="info" sx={{ mb: 2 }}>
              {demoNotice}
            </Alert>
          )}
          <BookingsPage />
        </Container>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
