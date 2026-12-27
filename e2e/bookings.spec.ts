import { expect, test, type Page } from '@playwright/test';

/**
 * Tuesday, 09:00 local time. The seed for this day contains Daily stand-up 09:30–10:00,
 * Candidate interview 11:00–12:30, Design review 14:00–15:00 and an untitled one 16:30–17:30.
 */
const NOW = new Date(2030, 0, 15, 9, 0);

async function openApp(page: Page, path = '/') {
  await page.clock.setFixedTime(NOW);
  await page.goto(path);
  await expect(page.getByText('Candidate interview')).toBeVisible();
}

const form = (page: Page) => page.getByRole('dialog');

async function fillForm(page: Page, title: string, start: string, end: string) {
  await form(page).getByLabel('Start').selectOption(start);
  await form(page).getByLabel('End').selectOption(end);
  await form(page).getByLabel('Title').fill(title);
}

test('creates, edits and deletes a booking', async ({ page }) => {
  await openApp(page);

  await page.getByRole('button', { name: '12:30–13:00 Available' }).click();
  await fillForm(page, 'Team lunch', '12:30', '13:30');
  await page.getByRole('button', { name: 'Book room' }).click();
  await expect(page.getByText('Room booked: 12:30–13:30.')).toBeVisible();
  await expect(page.getByText('12:30–13:30 · Booked')).toBeVisible();

  await page.getByRole('button', { name: 'Edit Team lunch, 12:30–13:30' }).click();
  await fillForm(page, 'Long team lunch', '12:30', '14:00');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('12:30–14:00 · Booked')).toBeVisible();

  // Demo data survives a reload.
  await page.reload();
  await page.getByRole('button', { name: 'Delete Long team lunch, 12:30–14:00' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('Booking deleted.')).toBeVisible();
  await expect(page.getByText('Long team lunch')).toBeHidden();
  await expect(page.getByRole('button', { name: '12:30–13:00 Available' })).toBeVisible();
});

test('prevents invalid and overlapping bookings', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: '13:00–13:30 Available' }).click();

  const start = form(page).getByLabel('Start');
  await expect(start.getByRole('option', { name: '11:00 – booked' })).toBeDisabled();
  await expect(form(page).getByRole('option', { name: '14:15 (75 min) – booked' })).toBeDisabled();

  // Free today, but taken by "Client call" 15:15–16:00 tomorrow.
  await fillForm(page, 'Overlap', '15:00', '16:00');
  await form(page).getByLabel('Date').fill('2030-01-16');
  await expect(form(page).getByText('Already booked 15:15–16:00.')).toBeVisible();
  await page.getByRole('button', { name: 'Book room' }).click();
  await expect(form(page)).toBeVisible();

  await form(page).getByLabel('Date').fill('2030-01-14');
  await expect(form(page).getByText('Choose today or a later date.')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(page.getByText('Sprint retrospective')).toBeVisible();
  await expect(page.getByRole('button', { name: 'New booking' })).toBeDisabled();
});

test('recovers when another tab books the same time first', async ({ page, context }) => {
  await openApp(page);
  await page.getByRole('button', { name: '13:00–13:30 Available' }).click();
  await fillForm(page, 'My meeting', '13:00', '14:00');

  const colleague = await context.newPage();
  await openApp(colleague);
  await colleague.getByRole('button', { name: '13:00–13:30 Available' }).click();
  await fillForm(colleague, 'Colleague meeting', '13:00', '13:45');
  await colleague.getByRole('button', { name: 'Book room' }).click();
  await expect(colleague.getByText('13:00–13:45 · Booked')).toBeVisible();
  await colleague.close();

  const response = page.waitForResponse((r) => r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Book room' }).click();
  expect((await response).status()).toBe(409);

  await expect(page.getByText('Someone else has just booked this time')).toBeVisible();
  await expect(form(page).getByLabel('Date')).toHaveValue('2030-01-15');
  await expect(form(page).getByLabel('Start')).toHaveValue('13:00');
  await expect(form(page).getByLabel('End')).toHaveValue('14:00');
  await expect(form(page).getByLabel('Title')).toHaveValue('My meeting');

  await form(page).getByLabel('Start').selectOption('15:00');
  await page.getByRole('button', { name: 'Book room' }).click();
  await expect(page.getByText('15:00–16:00 · Booked')).toBeVisible();
  await expect(page.getByText('13:00–13:45 · Booked')).toBeVisible();
});

test('demonstrates a conflict with ?demo=conflict', async ({ page }) => {
  await openApp(page, '/?demo=conflict');
  await expect(page.getByText(/Demo mode/)).toBeVisible();
  await page.getByRole('button', { name: '15:00–15:30 Available' }).click();
  await page.getByRole('button', { name: 'Book room' }).click();
  await expect(page.getByText('Someone else has just booked this time')).toBeVisible();
  await expect(page.getByText('Booked by a colleague')).toBeVisible();
});
