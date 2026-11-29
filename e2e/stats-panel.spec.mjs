import { test, expect, openSetup, backToTopics, openGame, chooseSettings, play, injectStats } from './helpers.mjs';

const entry = (o) => ({ date: '2026-11-28T18:15:00Z', line: 'Find the country · Europe: 10 of 49 countries · 3 tries · timer off', mode: 'find', kind: 'game', found: 10, total: 10,
  firstTry: 9, missed: 0, timeMs: null, endedEarly: false, best: false, ...o });
const STATS = {
  bests: { 'find|-|europe|20|3': { found: 10, total: 10, firstTry: 9, timeMs: null, date: '2026-11-28T18:15:00Z', line: 'Find the country · Europe: 10 of 49 countries · 3 tries · timer off' } },
  history: [
    entry({ best: true }),
    entry({ kind: 'review', date: '2026-11-27T09:05:00Z' }),
    entry({ kind: 'practice', date: '2026-11-26T09:05:00Z' }),
    entry({ endedEarly: true, found: 4, total: 10, date: '2026-11-25T09:05:00Z' }),
  ],
  countries: { find: { FRA: [5, 3, 0], DEU: [4, 0, 2] }, 'flag-pick': { MLI: [2, 2, 0] } },
};
const stats = (page) => page.locator('#start-stats');
const overlay = (page) => page.locator('#stats-overlay');

test('the Stats button is there on a fresh browser, and the panel shows its empty state', async ({ page }) => {
  await openGame(page);
  await expect(stats(page)).toBeVisible();
  await stats(page).click();
  await expect(page.locator('#stats-bests li')).toHaveText('No bests yet.');
  await expect(page.locator('#stats-recent li')).toHaveText('No games yet.');
  await expect(page.locator('#stats-missed li')).toHaveText('Nothing missed yet.');
  await expect(page.locator('#stats-reset')).toBeDisabled(); // nothing to reset
});

test('lists bests, recent games with badges, and most missed for the chosen mode', async ({ page }) => {
  await injectStats(page, STATS);
  await openGame(page);
  await stats(page).click();
  await expect(overlay(page)).toBeVisible();
  await expect(page.locator('#stats-bests li')).toHaveCount(1);
  await expect(page.locator('#stats-bests li').first()).toContainText('10 / 10 · 9 first try');
  await expect(page.locator('#stats-bests li').first()).toContainText('28 Nov');
  const recent = page.locator('#stats-recent li');
  await expect(recent).toHaveCount(4);
  await expect(recent.nth(0).locator('.stats-badge')).toHaveText(['Best']);
  await expect(recent.nth(1).locator('.stats-badge')).toHaveText(['Review']);
  await expect(recent.nth(2).locator('.stats-badge')).toHaveText(['Practice']);
  await expect(recent.nth(3).locator('.stats-badge')).toHaveText(['Ended early']);
  // Most missed opens on the card's mode (Find), worst first, with flags
  const missed = page.locator('#stats-missed li');
  await expect(missed).toHaveCount(2);
  await expect(missed.nth(0)).toContainText('France');
  await expect(missed.nth(0)).toContainText('missed 3 of 5');
  await expect(missed.nth(0).locator('img')).toHaveCount(1);
  await expect(missed.nth(1)).toContainText('Germany');
  await page.locator('#stats-mode').selectOption('flag-pick');
  await expect(missed).toHaveCount(1);
  await expect(missed.first()).toContainText('Mali');
  await page.locator('#stats-mode').selectOption('name');
  await expect(missed.first()).toHaveText('Nothing missed yet.');
});

test('Esc closes the panel and focus returns to the Stats button', async ({ page }) => {
  await injectStats(page, STATS);
  await openGame(page);
  await stats(page).click();
  await expect(overlay(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(overlay(page)).toBeHidden();
  await expect(stats(page)).toBeFocused();
  await stats(page).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(overlay(page)).toBeHidden();
  await expect(stats(page)).toBeFocused();
});

test('Reset needs two clicks, clears stats and leaves a saved game alone', async ({ page }) => {
  await injectStats(page, STATS);
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe', count: 10, timer: false });
  await play(page);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(page.locator('#start-continue')).toBeVisible();
  await stats(page).click();
  const reset = page.locator('#stats-reset');
  await reset.click();
  await expect(reset).toHaveText('Really reset?');
  await expect(page.locator('#stats-recent li')).toHaveCount(4); // one click changes nothing
  await reset.click();
  await expect(reset).toHaveText('Reset stats');
  await expect(page.locator('#stats-bests li')).toHaveText('No bests yet.');
  await expect(page.locator('#stats-recent li')).toHaveText('No games yet.');
  await expect(page.locator('#stats-missed li')).toHaveText('Nothing missed yet.');
  await expect(reset).toBeDisabled(); // nothing left to reset
  await page.keyboard.press('Escape');
  await expect(stats(page)).toBeVisible();
  await expect(page.locator('.topic-tile[data-topic="countries"] .topic-best')).toContainText('Not played yet');
  await openSetup(page, 'countries');
  await expect(page.locator('#start-best')).toHaveText('No best yet for these options');
  await expect(page.locator('#start-practice')).toBeHidden();
  await backToTopics(page);
  await expect(page.locator('#start-continue')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('geogame.v1.stats'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('geogame.v1.game'))).not.toBeNull();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('#game-panel')).toBeVisible();
});

test('the debug panel has a Clear stats button', async ({ page }) => {
  await injectStats(page, STATS);
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe', count: 20, tries: 3 });
  await expect(page.locator('#start-best')).toContainText('Best: 10 / 10');
  // The start card's scrim covers the debug panel, so dispatch the click rather than aiming at it.
  await page.getByRole('button', { name: 'Clear stats' }).dispatchEvent('click');
  await expect(page.locator('#start-best')).toHaveText('No best yet for these options');
});
