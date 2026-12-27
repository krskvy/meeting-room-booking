import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';

const root = createRoot(document.getElementById('root')!);

// The mock API is the application's backend, so it must be ready before the first request.
const mockApi = import('./mocks/browser').then(({ startMockApi }) => startMockApi());

mockApi.then(
  ({ demoNotice }) =>
    root.render(
      <StrictMode>
        <App demoNotice={demoNotice} />
      </StrictMode>,
    ),
  (error: unknown) => {
    console.error(error);
    root.render(
      <p role="alert">
        The demo API could not start. It needs a browser that allows service workers (HTTPS or
        localhost, and not a private window that blocks them).
      </p>,
    );
  },
);
