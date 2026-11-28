import { test, expect, startGame, target, clickCountry, clickCountryBox, clickOcean, countryEl, wrongNeighbour } from './helpers.mjs';

const tries = (page) => page.locator('#gp-tries');
const message = (page) => page.locator('#gp-message');

test('a correct click turns the country green and asks the next one', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  const first = await target(page);
  await expect(page.locator('#gp-prompt')).toHaveText(first.name);
  await clickCountry(page, first.id);
  await expect(countryEl(page, first.id)).toHaveAttribute('data-state', 'correct');
  const second = await target(page);
  expect(second.id).not.toBe(first.id);
  await expect(page.locator('#gp-prompt')).toHaveText(second.name);
  await expect(page.locator('#gp-counts')).toContainText('1 / 10 found');
});

test('a wrong click flashes that country red, says how far out, and uses a try', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  const t = await target(page);
  const wrong = wrongNeighbour(t.id);
  await clickCountry(page, wrong);
  await expect(countryEl(page, wrong)).toHaveAttribute('data-state', 'wrong');
  await expect(message(page)).toContainText('km out');
  await expect(tries(page)).toHaveAttribute('aria-label', '2 tries left');
  await expect(page.locator('#gp-prompt')).toHaveText(t.name); // still the same question
});

test('an ocean click costs nothing', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  await clickOcean(page);
  await expect(tries(page)).toHaveAttribute('aria-label', '3 tries left');
  await expect(message(page)).toHaveText('');
});

test('a greyed-out country (outside the region) costs nothing', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  await expect(countryEl(page, 'TUR')).toHaveAttribute('data-outside', '');
  await clickCountryBox(page, 'TUR');
  await expect(tries(page)).toHaveAttribute('aria-label', '3 tries left');
  await expect(message(page)).toHaveText('');
});

test('the last-try hint shows a subregion', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  const t = await target(page);
  await expect(page.locator('#gp-hint')).toBeHidden();
  await clickCountry(page, wrongNeighbour(t.id));
  await expect(page.locator('#gp-hint')).toBeHidden();
  await clickCountry(page, wrongNeighbour(t.id, [wrongNeighbour(t.id)]));
  await expect(tries(page)).toHaveAttribute('aria-label', '1 try left');
  await expect(page.locator('#gp-hint')).toBeVisible();
  await expect(page.locator('#gp-hint span')).toHaveText(/\S/);
});

test('with 1 try there is never a hint, and the miss reveals the country', async ({ page }) => {
  await startGame(page, { mode: 'find', tries: 1 });
  const t = await target(page);
  await clickCountry(page, wrongNeighbour(t.id));
  await expect(page.locator('#gp-hint')).toBeHidden();
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'missed');
});

test('Skip reveals the country as missed and offers Next', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  const t = await target(page);
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'missed');
  await expect(message(page)).toHaveText(`Here is ${t.name}`);
  await expect(page.getByRole('button', { name: 'Skip' })).toBeHidden();
  await page.getByRole('button', { name: 'Next →' }).click();
  expect((await target(page)).id).not.toBe(t.id);
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible();
});

test('Flags beside answers On: the reveal shows the flag', async ({ page }) => {
  await startGame(page, { mode: 'find', showFlags: true });
  const t = await target(page);
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(message(page).locator('img[alt^="Flag of"]')).toHaveAttribute('alt', `Flag of ${t.name}`);
});

test('Flags beside answers Off: no flag in the message', async ({ page }) => {
  await startGame(page, { mode: 'find', showFlags: false });
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(message(page)).toContainText('Here is');
  await expect(message(page).locator('img')).toHaveCount(0);
});

test('a wrong guess leaves no colour behind once the flash is over', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  const t = await target(page);
  const wrong = wrongNeighbour(t.id);
  await clickCountry(page, wrong); // the pointer stays over it, so it was hovered when it flashed
  await expect(countryEl(page, wrong)).toHaveAttribute('data-state', 'wrong');
  await clickOcean(page); // move away
  await expect(countryEl(page, wrong)).not.toHaveAttribute('data-state', /.+/); // back to uncoloured, not stuck on hover
});
