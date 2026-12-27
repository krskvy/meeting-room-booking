import { setupWorker } from 'msw/browser';
import { createBookingHandlers, type MockScenario } from './handlers/bookings';
import { createBookingStore } from './store/bookingStore';
import { createSeedBookings } from './store/seed';

const LATENCY_MS = 350;

const DEMO_SCENARIOS: Record<string, { scenario: MockScenario; notice: string }> = {
  conflict: {
    scenario: { conflictOnNextWrite: true },
    notice:
      'Demo mode: the next time you save a booking, a colleague will have taken that slot a moment earlier.',
  },
  'server-error': {
    scenario: { failReads: true },
    notice: 'Demo mode: the server fails every time bookings are loaded.',
  },
};

/**
 * Starts the mock API. `?demo=conflict` and `?demo=server-error` select a documented failure scenario;
 * the returned notice tells the user that it is active.
 */
export async function startMockApi(): Promise<{ demoNotice?: string }> {
  const demo = DEMO_SCENARIOS[new URLSearchParams(window.location.search).get('demo') ?? ''];
  const worker = setupWorker(
    ...createBookingHandlers({
      store: createBookingStore(window.localStorage, createSeedBookings),
      latencyMs: LATENCY_MS,
      scenario: demo && { ...demo.scenario },
    }),
  );
  await worker.start({
    quiet: true,
    onUnhandledFrame: 'bypass',
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
  });
  return { demoNotice: demo?.notice };
}
