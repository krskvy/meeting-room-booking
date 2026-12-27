import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest';
import { NOW, server } from './mockApi';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));

beforeEach(() => {
  // Only the date is fixed. Timers stay real, so requests and user events work as usual.
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.useRealTimers();
});

afterAll(() => server.close());
