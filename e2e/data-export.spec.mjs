import { readFile } from 'node:fs/promises';
import { test, expect, backToTopics, openGame, chooseSettings, play, injectStats, playRound } from './helpers.mjs';

const STATS = {
  bests: { 'find|-|europe|20|3': { found: 10, total: 10, firstTry: 9, timeMs: null, date: '2026-11-28T18:15:00Z', line: 'Find the country · Europe: 10 of 49 countries · 3 tries · timer off' } },
  history: [{ date: '2026-11-28T18:15:00Z', line: 'Find the country · Europe: 10 of 49 countries · 3 tries · timer off', mode: 'find', kind: 'game', found: 10, total: 10, firstTry: 9, missed: 0, timeMs: null, endedEarly: false, best: true }],
  countries: { find: { FRA: [5, 3, 0] } },
};
const stats = (page) => page.locator('#start-stats');

// Clicks an export button and returns the downloaded file's name and parsed content.
async function download(page, buttonName) {
  const wait = page.waitForEvent('download');
  await page.getByRole('button', { name: buttonName }).click();
  const d = await wait;
  return { name: d.suggestedFilename(), file: JSON.parse(await readFile(await d.path(), 'utf8')) };
}

// A saved game in progress, then back to the start card with the Continue button.
async function withSavedGame(page) {
  await openGame(page);
  await chooseSettings(page, { mode: 'name', level: 'easy', region: 'europe', count: 10, tries: 3, timer: false });
  await play(page);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(page.locator('#start-continue')).toBeVisible();
}

test('Export everything downloads the three parts under a dated name', async ({ page }) => {
  await injectStats(page, STATS);
  await withSavedGame(page);
  await stats(page).click();
  const { name, file } = await download(page, 'Export everything');
  expect(name).toMatch(/^geogame-\d{4}-\d{2}-\d{2}\.json$/);
  expect(file).toMatchObject({ app: 'geogame', v: 1, kind: 'everything' });
  expect(Date.parse(file.exportedAt)).not.toBeNaN();
  expect(file.game).toMatchObject({ v: 1, settings: { mode: 'name', level: 'easy', region: 'europe' } });
  expect(file.game.game.order).toHaveLength(10);
  expect(file.prefs.settings).toMatchObject({ mode: 'name', level: 'easy', region: 'europe', count: 10 });
  expect(file.stats.v).toBe(1);
  expect(Object.keys(file.stats.bests)).toEqual(['find|-|europe|20|3']);
});

test('Export saved game downloads only the game', async ({ page }) => {
  await withSavedGame(page);
  await stats(page).click();
  const { name, file } = await download(page, 'Export saved game');
  expect(name).toMatch(/^geogame-game-\d{4}-\d{2}-\d{2}\.json$/);
  expect(Object.keys(file)).toEqual(['app', 'v', 'kind', 'exportedAt', 'game']);
  expect(file.kind).toBe('game');
});

test('Export saved game is disabled without a saved game; Export everything still works (settings only)', async ({ page }) => {
  await openGame(page);
  await stats(page).click();
  await expect(page.getByRole('button', { name: 'Export saved game' })).toBeDisabled();
  const { file } = await download(page, 'Export everything');
  expect(Object.keys(file)).toEqual(['app', 'v', 'kind', 'exportedAt', 'prefs']);
});

test('a game that has just finished is not a saved game', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe', count: 10, tries: 3, timer: false });
  await play(page);
  await playRound(page, { mode: 'find' }, 10);
  await page.getByRole('button', { name: 'Play again' }).click();
  await backToTopics(page);
  await stats(page).click();
  await expect(page.getByRole('button', { name: 'Export saved game' })).toBeDisabled();
  const { file } = await download(page, 'Export everything');
  expect(file.game).toBeUndefined();
  expect(file.stats.history).toHaveLength(1); // the finished game's stats are there
});
