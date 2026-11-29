import { test, expect, openGame, chooseSettings, play, playRound, target, injectStats } from './helpers.mjs';

// seen, missed, shaky per country. FRA, DEU, ITA are in Europe; MLI and NGA are in Africa; DEU is only shaky.
const WEAK = { find: { FRA: [3, 2, 0], DEU: [4, 0, 2], ITA: [2, 1, 0], MLI: [5, 5, 0], NGA: [4, 3, 1], ESP: [6, 0, 0] } };
const practice = (page) => page.locator('#start-practice');

test('hidden with no record', async ({ page }) => {
  await openGame(page);
  await expect(practice(page)).toBeHidden();
});

test('counts the weakest in the selected mode and region; nothing for a mode without a record', async ({ page }) => {
  await injectStats(page, { countries: WEAK });
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe' });
  await expect(practice(page)).toHaveText('Practise your weakest 3'); // ESP never missed; the African ones are out of region
  await chooseSettings(page, { region: 'africa' });
  await expect(practice(page)).toHaveText('Practise your weakest 2');
  await chooseSettings(page, { region: null });
  await expect(practice(page)).toHaveText('Practise your weakest 5');
  await chooseSettings(page, { mode: 'name' });
  await expect(practice(page)).toBeHidden();
});

test('a practice game asks exactly those countries, says Practice, sets no best and offers Review', async ({ page }) => {
  await injectStats(page, { countries: WEAK });
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe', count: 10, tries: 3, timer: false });
  await practice(page).click();
  await expect(page.locator('#game-panel')).toBeVisible();
  expect(await page.evaluate(() => window.__geogame.settings())).toBe('Practice · Find the country · Europe: 3 countries · 3 tries · timer off');
  const asked = await playRound(page, { mode: 'find' }, 3, (i) => (i === 0 ? 'miss' : 'ok'));
  expect([...asked.asked].sort()).toEqual(['DEU', 'FRA', 'ITA']);
  await expect(page.locator('#ep-title')).toHaveText('Practice done!');
  await expect(page.locator('#ep-badge')).toBeHidden();
  await expect(page.locator('#ep-summary dt', { hasText: /^Best$/ })).toHaveCount(0);
  await expect(page.locator('#ep-review')).toHaveText('Review 1 country');
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.locator('#start-best')).toHaveText('No best yet for these options');
});

test('a practice game saves and continues', async ({ page }) => {
  await injectStats(page, { countries: WEAK });
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe', timer: false });
  await practice(page).click();
  const t = await target(page);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(page.locator('#start-saved')).toContainText('Saved game: Countries · Find it · Europe, practice — 0 of 3');
  await page.getByRole('button', { name: 'Continue' }).click();
  expect(await page.evaluate(() => window.__geogame.settings())).toMatch(/^Practice · Find the country · Europe: 3 countries/);
  expect(await target(page)).toEqual(t);
});
