import { test, expect, openSetup, backToTopics, openGame, chooseSettings, play, startGame } from './helpers.mjs';

const MODES = ['find', 'name', 'flag-name', 'flag-pick', 'capital-name', 'capital-find'];
import { showOption, optionRow } from './helpers.mjs';
const row = (page) => optionRow(page, 'Time per country');

test('the Time per country choice is in all six modes, after Timer in the Clock menu, defaulting to Off with the five choices', async ({ page }) => {
  await openGame(page);
  for (const mode of MODES) {
    await chooseSettings(page, { mode });
    await showOption(page, 'Time per country');
    await expect(row(page), mode).toBeVisible();
    await expect(row(page).locator('label'), mode).toHaveText(['Off', '10 s', '20 s', '30 s', '60 s']);
    await expect(row(page).locator('input:checked + span'), mode).toHaveText('Off');
  }
  const legends = await page.locator('#setup-menu fieldset legend').allTextContents();
  expect(legends.indexOf('Time per country')).toBe(legends.indexOf('Timer') + 1);
});

test('the choice is shown in the Clock row, remembered across a reload and kept in the saved game\'s summary', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe', count: 10, tries: 3, timer: false, countdown: 20 });
  await expect(page.locator('#setup-rows [data-row="clock"] .row-value')).toHaveText('20 s each');
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await openSetup(page);
  await showOption(page, 'Time per country');
  await expect(row(page).locator('input:checked + span')).toHaveText('20 s');
  await play(page);
  expect(await page.evaluate(() => window.__geogame.settings())).toMatch(/ · timer off · 20 s per country$/);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(page.locator('#start-saved')).toContainText('Saved game: Countries · Find it');
  await chooseSettings(page, { countdown: 0 }); // the dock's options apply to New game only
  await backToTopics(page);
  await expect(page.locator('#start-saved')).toContainText('Countries · Find it');
});

test('Off leaves the options summary and the settings line as they were', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  expect(await page.evaluate(() => window.__geogame.settings())).toBe('Find the country · Europe: 10 of 49 countries · 3 tries · timer off');
});
