import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../../../app/App';
import { installMockApi, server, TODAY, TOMORROW, YESTERDAY } from '../../../test/mockApi';

const planning = { date: TODAY, start: '14:00', end: '15:00', title: 'Planning' };
const errorBody = { code: 'INTERNAL_ERROR', message: 'Simulated server error.' };

async function renderLoadedApp() {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('list', { name: 'Schedule' });
  return user;
}

const slot = (name: RegExp) => screen.getByRole('button', { name });
const field = (name: RegExp) => within(screen.getByRole('dialog')).getByLabelText(name);
const submitButton = () => screen.getByRole('button', { name: /Book room|Save changes/ });

async function setDate(user: ReturnType<typeof userEvent.setup>, input: HTMLElement, date: string) {
  await user.clear(input);
  await user.type(input, date);
}

/** Opens the form from the 13:00 slot; 13:00–14:00 is suggested. */
async function openFormAt13(user: ReturnType<typeof userEvent.setup>, title = 'Interview') {
  await user.click(slot(/13:00–13:30 Available/));
  await user.type(field(/Title/), title);
}

describe('viewing bookings', () => {
  it('shows a loading state, then booked, free and past times', async () => {
    installMockApi([planning, { date: TODAY, start: '09:00', end: '10:00' }]);
    render(<App />);
    expect(screen.getByRole('status', { name: 'Loading bookings' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New booking' })).toBeDisabled();

    expect(await screen.findByText('Planning')).toBeInTheDocument();
    expect(screen.getByText('14:00–15:00 · Booked')).toBeInTheDocument();
    expect(screen.getByText('Untitled booking')).toBeInTheDocument();
    expect(screen.getByText('09:00–10:00 · Ended')).toBeInTheDocument();
    expect(screen.getByText('10:00–12:00')).toBeInTheDocument();
    expect(screen.getByText('Past')).toBeInTheDocument();
    expect(slot(/12:00–12:30 Available/)).toBeEnabled();
    expect(screen.queryByRole('button', { name: /14:00–14:30/ })).not.toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    installMockApi();
    await renderLoadedApp();
    expect(screen.getByText(/No bookings yet/)).toBeInTheDocument();
  });

  it('reports a loading error and recovers with "Try again"', async () => {
    const scenario = { failReads: true };
    installMockApi([planning], scenario);
    const user = userEvent.setup();
    render(<App />);
    // The query retries once before it reports the error.
    const alert = await screen.findByRole('alert', {}, { timeout: 3000 });
    expect(alert).toHaveTextContent('Bookings could not be loaded.');

    scenario.failReads = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Planning')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('changes the date with previous, next, Today and the date picker', async () => {
    installMockApi([{ ...planning, date: TOMORROW }]);
    const user = await renderLoadedApp();
    const heading = () => screen.getByRole('heading', { level: 2 });
    expect(heading()).toHaveTextContent('Tuesday, 15 January 2030');

    await user.click(screen.getByRole('button', { name: 'Next day' }));
    expect(heading()).toHaveTextContent('Wednesday, 16 January 2030');
    expect(await screen.findByText('Planning')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(heading()).toHaveTextContent('Tuesday, 15 January 2030');

    await setDate(user, screen.getByLabelText('Date', { selector: 'input' }), '2030-03-01');
    expect(heading()).toHaveTextContent('Friday, 1 March 2030');
  });

  it('says so when no time is left today', async () => {
    vi.setSystemTime(new Date(2030, 0, 15, 17, 45));
    installMockApi([planning]);
    await renderLoadedApp();
    expect(screen.getByText(/No time left to book on this day/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Available/ })).not.toBeInTheDocument();
  });

  it('is read-only for past dates', async () => {
    installMockApi([{ ...planning, date: YESTERDAY }]);
    const user = await renderLoadedApp();
    await user.click(screen.getByRole('button', { name: 'Previous day' }));

    expect(await screen.findByText('Planning')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New booking' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Available|Edit|Delete/ })).not.toBeInTheDocument();
  });
});

describe('creating a booking', () => {
  it('books the chosen slot and confirms it', async () => {
    const { store } = installMockApi([planning]);
    const user = await renderLoadedApp();
    await openFormAt13(user);
    await user.selectOptions(field(/End/), '13:45');
    await user.click(submitButton());

    expect(await screen.findByText('13:00–13:45 · Booked')).toBeInTheDocument();
    expect(await screen.findByText('Room booked: 13:00–13:45.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(store.findAll()).toHaveLength(2);
    // The slot button that opened the dialog is gone, so focus continues from the day heading.
    expect(screen.getByRole('heading', { level: 2 })).toHaveFocus();
  });

  it('suggests the first free slot and does not need a title', async () => {
    const { store } = installMockApi([{ date: TODAY, start: '12:00', end: '13:00' }]);
    const user = await renderLoadedApp();
    await user.click(screen.getByRole('button', { name: 'New booking' }));
    expect(field(/Start/)).toHaveValue('13:00');
    await user.click(submitButton());
    await waitFor(() => expect(store.findAll()).toHaveLength(2));
    expect(store.findAll()[1]).not.toHaveProperty('title');
  });

  it('keeps the duration when the start changes, and shortens it before the next booking', async () => {
    installMockApi([planning]);
    const user = await renderLoadedApp();
    await openFormAt13(user);
    await user.selectOptions(field(/Start/), '12:30');
    expect(field(/End/)).toHaveValue('13:30');
    await user.selectOptions(field(/Start/), '13:30');
    expect(field(/End/)).toHaveValue('14:00');
  });

  it('does not offer past or booked times', async () => {
    installMockApi([planning]);
    const user = await renderLoadedApp();
    await openFormAt13(user);
    expect(screen.getByRole('option', { name: '11:45 – past' })).toBeDisabled();
    expect(screen.getByRole('option', { name: '14:00 – booked' })).toBeDisabled();
    expect(screen.getByRole('option', { name: '14:15 (75 min) – booked' })).toBeDisabled();
  });

  it('shows validation errors next to the fields and sends nothing', async () => {
    const { store } = installMockApi([
      { ...planning, date: TOMORROW, start: '13:00', end: '14:00' },
    ]);
    const user = await renderLoadedApp();
    await openFormAt13(user);

    await setDate(user, field(/Date/), YESTERDAY);
    expect(await screen.findByText('Choose today or a later date.')).toBeInTheDocument();
    expect(field(/Date/)).toBeInvalid();

    await setDate(user, field(/Date/), TOMORROW);
    expect(await screen.findByText(/Already booked 13:00–14:00\./)).toBeInTheDocument();
    expect(field(/Start/)).toHaveAccessibleDescription(/Already booked 13:00–14:00/);

    await user.type(field(/Title/), 'x'.repeat(100));
    expect(await screen.findByText('Use at most 100 characters.')).toBeInTheDocument();

    await user.click(submitButton());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(store.findAll()).toHaveLength(1);
  });

  it('sends one request even if the user submits repeatedly', async () => {
    installMockApi();
    let requests = 0;
    let respond = () => {};
    server.use(
      http.post('*/api/bookings', async ({ request }) => {
        requests += 1;
        await new Promise<void>((resolve) => (respond = resolve));
        return HttpResponse.json(
          { ...((await request.json()) as object), id: '1' },
          { status: 201 },
        );
      }),
    );
    const user = await renderLoadedApp();
    await openFormAt13(user);
    const button = submitButton();
    await user.dblClick(button);
    await user.type(field(/Title/), '{Enter}');
    expect(button).toBeDisabled();
    await waitFor(() => expect(requests).toBe(1));

    respond();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(requests).toBe(1);
  });

  it('keeps the form and its values when the server fails, and allows a retry', async () => {
    const { store } = installMockApi();
    server.use(
      http.post('*/api/bookings', () => HttpResponse.json(errorBody, { status: 500 }), {
        once: true,
      }),
    );
    const user = await renderLoadedApp();
    await openFormAt13(user);
    await user.click(submitButton());

    expect(await screen.findByText('The booking was not saved')).toBeInTheDocument();
    expect(field(/Title/)).toHaveValue('Interview');

    await user.click(submitButton());
    await waitFor(() => expect(store.findAll()).toHaveLength(1));
  });
});

describe('conflicts reported by the server', () => {
  it('keeps the input, refreshes the list and allows another time', async () => {
    const { store } = installMockApi([planning]);
    const user = await renderLoadedApp();
    await openFormAt13(user);

    // Another user books the same time after this client has loaded the list.
    store.insert({ date: TODAY, start: '13:00', end: '14:00', title: 'Board call' });
    await user.click(submitButton());

    const alert = await screen.findByText('Someone else has just booked this time');
    expect(alert).toBeInTheDocument();
    expect(field(/Date/)).toHaveValue(TODAY);
    expect(field(/Start/)).toHaveValue('13:00');
    expect(field(/End/)).toHaveValue('14:00');
    expect(field(/Title/)).toHaveValue('Interview');
    // Refetched: the other booking is on the timeline and its time is marked in the form.
    expect(screen.getByText('Board call')).toBeInTheDocument();
    expect(await screen.findByText(/Already booked 13:00–14:00\./)).toBeInTheDocument();

    await user.selectOptions(field(/Start/), '15:00');
    expect(alert).not.toBeInTheDocument();
    await user.click(submitButton());

    expect(await screen.findByText('15:00–16:00 · Booked')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(store.findAll().map(({ title }) => title)).toEqual([
      'Planning',
      'Board call',
      'Interview',
    ]);
  });

  it('leaves the original booking unchanged when an edit conflicts', async () => {
    const { store, bookings } = installMockApi([planning]);
    const user = await renderLoadedApp();
    await user.click(slot(/Edit Planning/));
    await user.selectOptions(field(/Start/), '16:00');
    store.insert({ date: TODAY, start: '16:30', end: '17:30' });
    await user.click(submitButton());

    expect(await screen.findByText('Someone else has just booked this time')).toBeInTheDocument();
    expect(field(/Start/)).toHaveValue('16:00');
    expect(field(/End/)).toHaveValue('17:00');
    expect(store.findAll()).toHaveLength(2);
    expect(store.findAll()[0]).toEqual(bookings[0]);
  });
});

describe('editing and deleting', () => {
  it('updates a booking that overlaps its own old time', async () => {
    const { store } = installMockApi([planning]);
    const user = await renderLoadedApp();
    await user.click(slot(/Edit Planning/));
    expect(field(/Title/)).toHaveValue('Planning');
    await user.selectOptions(field(/End/), '15:30');
    await user.clear(field(/Title/));
    await user.click(submitButton());

    expect(await screen.findByText('14:00–15:30 · Booked')).toBeInTheDocument();
    expect(store.findAll()).toHaveLength(1);
    expect(screen.getByText('Untitled booking')).toBeInTheDocument();
  });

  it('follows a booking that was moved to another date', async () => {
    installMockApi([planning]);
    const user = await renderLoadedApp();
    await user.click(slot(/Edit Planning/));
    await setDate(user, field(/Date/), TOMORROW);
    await user.click(submitButton());
    expect(await screen.findByText('Wednesday, 16 January 2030')).toBeInTheDocument();
    expect(await screen.findByText('Planning')).toBeInTheDocument();
  });

  it('deletes a booking only after confirmation', async () => {
    const { store } = installMockApi([planning]);
    const user = await renderLoadedApp();

    await user.click(slot(/Delete Planning/));
    await user.click(screen.getByRole('button', { name: 'Keep booking' }));
    expect(store.findAll()).toHaveLength(1);

    await user.click(slot(/Delete Planning/));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete this booking?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Booking deleted.')).toBeInTheDocument();
    expect(store.findAll()).toHaveLength(0);
    expect(slot(/14:00–14:30 Available/)).toBeInTheDocument();
  });

  it('explains when a booking has already been deleted by someone else', async () => {
    const { store, bookings } = installMockApi([planning]);
    const user = await renderLoadedApp();
    await user.click(slot(/Delete Planning/));
    store.remove(bookings[0]!.id);
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('This booking has already been deleted.')).toBeInTheDocument();
    expect(screen.queryByText('Planning')).not.toBeInTheDocument();
  });
});
