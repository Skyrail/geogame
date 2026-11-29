import { test, expect, startGame, target, countryEl } from './helpers.mjs';

// Skips one country (so it is missed), then ends the game from the pause menu: two clicks within the confirm window.
async function missOneThenEnd(page) {
  const t = await target(page);
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('button', { name: 'Next →' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.locator('#pause-end').click();
  await expect(page.locator('#pause-end')).toHaveText('Sure? End game');
  await page.locator('#pause-end').click();
  await expect(page.locator('#end-panel')).toBeVisible();
  return t;
}

const missedList = (page) => page.locator('#ep-lists section').first();

test('Pick the flag (hard): settings line, flags in the missed list, click to highlight', async ({ page }) => {
  await startGame(page, { mode: 'flag-pick', level: 'hard' });
  const t = await missOneThenEnd(page);
  await expect(page.locator('#ep-title')).toHaveText('Game ended');
  await expect(page.locator('#ep-settings')).toHaveText(/^Pick the flag \(hard\) · Europe: 10 of \d+ countries · 3 tries · timer off$/);
  await expect(missedList(page).locator('h3')).toHaveText('Missed (1)');
  await expect(missedList(page).locator('button img.ep-flag')).toHaveCount(1);
  await expect(page.locator('#ep-lists h3', { hasText: 'Not reached' })).toHaveText('Not reached (9)');
  await missedList(page).locator(`button[data-id="${t.id}"]`).click();
  await expect(countryEl(page, t.id)).toHaveAttribute('data-highlight', '');
});

test('Name the flag: end screen has the settings line and flags', async ({ page }) => {
  await startGame(page, { mode: 'flag-name' });
  const t = await missOneThenEnd(page);
  await expect(page.locator('#ep-settings')).toHaveText(/^Name the flag · Europe: 10 of \d+ countries · 3 tries · timer off$/);
  await expect(missedList(page).locator('button img.ep-flag')).toHaveCount(1);
  await missedList(page).locator(`button[data-id="${t.id}"]`).click();
  await expect(countryEl(page, t.id)).toHaveAttribute('data-highlight', '');
});

test('Find: flags in the missed list only when Flags beside answers is On', async ({ page }) => {
  await startGame(page, { mode: 'find', showFlags: true });
  await missOneThenEnd(page);
  await expect(missedList(page).locator('button img.ep-flag')).toHaveCount(1);
});

test('Find with Flags beside answers Off: plain-text missed list', async ({ page }) => {
  await startGame(page, { mode: 'find', showFlags: false });
  const t = await missOneThenEnd(page);
  await expect(page.locator('#ep-settings')).toHaveText(/^Find the country · Europe:/);
  await expect(missedList(page).locator('button')).toHaveCount(1);
  await expect(page.locator('#ep-lists img')).toHaveCount(0);
  await missedList(page).locator(`button[data-id="${t.id}"]`).click();
  await expect(countryEl(page, t.id)).toHaveAttribute('data-highlight', '');
});

test('Name the country: flags follow the option too', async ({ page }) => {
  await startGame(page, { mode: 'name', level: 'easy', showFlags: true });
  await missOneThenEnd(page);
  await expect(missedList(page).locator('button img.ep-flag')).toHaveCount(1);
});

test('Play again returns to the setup dock, with the same options', async ({ page }) => {
  await startGame(page, { mode: 'find', tries: 2 });
  await missOneThenEnd(page);
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.locator('#setup-dock')).toBeVisible();
  await expect(page.locator('#setup-title')).toHaveText('Countries');
  await expect(page.locator('#opt-mode-find')).toBeChecked();
  await expect(page.locator('#setup-rows [data-row="maxTries"] .row-value')).toHaveText('2');
  await page.locator('#setup-back').click();
  await expect(page.locator('#start-overlay')).toBeVisible();
  await expect(page.locator('#end-panel')).toBeHidden();
});
