import { test, expect, openGame, chooseSettings, play, startGame } from './helpers.mjs';

const MODES = ['find', 'name', 'flag-name', 'flag-pick', 'capital-name', 'capital-find'];
const row = (page) => page.locator('#opt-groups fieldset', { has: page.getByText('Time per country', { exact: true }) });

test('the Time per country row is in all six modes, after Timer, defaulting to Off with the five choices', async ({ page }) => {
  await openGame(page);
  for (const mode of MODES) {
    await chooseSettings(page, { mode });
    await expect(row(page), mode).toBeVisible();
    await expect(row(page).locator('label'), mode).toHaveText(['Off', '10 s', '20 s', '30 s', '60 s']);
    await expect(row(page).locator('input:checked + span'), mode).toHaveText('Off');
  }
  const legends = await page.locator('#opt-groups fieldset legend').allTextContents();
  expect(legends.indexOf('Time per country')).toBe(legends.indexOf('Timer') + 1);
});

test('the choice is shown in the options summary, remembered across a reload and kept in the saved game\'s summary', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe', count: 10, tries: 3, timer: false, countdown: 20 });
  await expect(page.locator('#opt-summary')).toHaveText(/^Options: Find the country · Europe: 10 of \d+ countries · 3 tries · timer off · 20 s per country$/);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await page.locator('#opt-summary').click();
  await expect(row(page).locator('input:checked + span')).toHaveText('20 s');
  await play(page);
  expect(await page.evaluate(() => window.__geogame.settings())).toMatch(/ · timer off · 20 s per country$/);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(page.locator('#start-saved')).toContainText('Game in progress (Find the country, 20 s per country)');
  await chooseSettings(page, { countdown: 0 }); // the card's options apply to New game only
  await expect(page.locator('#start-saved')).toContainText('20 s per country');
});

test('Off leaves the options summary and the settings line as they were', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  expect(await page.evaluate(() => window.__geogame.settings())).toBe('Find the country · Europe: 10 of 49 countries · 3 tries · timer off');
});
