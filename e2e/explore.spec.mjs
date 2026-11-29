import { test, expect, openGame, openExplore, exploreState, exploreSelect, setExplore, gameIds, viewBox } from './helpers.mjs';

// M22: Explore, a no-pressure way to browse the map.
const SAVE_KEY = 'geogame.v1.game';

test('the Explore tile opens the dock: no timer, pause button, progress bar or Play step', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  await expect(page.locator('#start-overlay')).toBeHidden();
  await expect(page.locator('#explore-title')).toHaveText('Explore');
  await expect(page.locator('#game-panel')).toBeHidden();
  await expect(page.locator('#pause-btn')).toBeHidden();
  await expect(page.locator('#start-play')).toBeHidden();
  const rows = await page.locator('#explore-rows [data-row]').evaluateAll((els) => els.map((e) => [e.dataset.row, e.querySelector('.row-value').textContent]));
  expect(rows).toEqual([['region', 'World'], ['names', 'On'], ['capitals', 'Off']]);
  expect(await exploreState(page)).toEqual({ open: true, region: null, selected: null, names: true, capitals: false });
  await expect(page.locator('#map .labels text:not([style*="none"])').first()).toBeAttached(); // names are on
});

test('Region works as in games: greys the rest, frames the region, and is apart from the game Region', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  const world = await viewBox(page);
  await setExplore(page, 'region', 'europe');
  await expect(page.locator('#explore-rows [data-row="region"] .row-value')).toHaveText('Europe');
  const ids = await gameIds(page);
  expect(ids.length).toBeGreaterThan(30);
  expect(ids.length).toBeLessThan(60);
  await expect(page.locator('#map .world:first-of-type .countries [data-outside]').first()).toBeAttached();
  expect(await viewBox(page)).not.toEqual(world);
  // The game's own region is untouched.
  const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('geogame.v1.prefs')));
  expect(prefs.explore.region).toBe('europe');
  expect(prefs.settings.region ?? null).toBeNull();
});

test('the names and capital-dot toggles show and hide labels and dots, and are remembered', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  await setExplore(page, 'region', 'europe');
  const shown = () => page.locator('#map .world:first-of-type .labels:not(.guess-labels) text').evaluateAll((els) => els.filter((e) => e.style.display !== 'none').length);
  expect(await shown()).toBeGreaterThan(5);
  await setExplore(page, 'names', false);
  expect(await shown()).toBe(0);
  await expect(page.locator('#map .world:first-of-type .capital-all .capital-dot')).toHaveCount(0);
  await setExplore(page, 'capitals', true);
  const dots = await page.locator('#map .world:first-of-type .capital-all .capital-dot').count();
  expect(dots).toBe((await gameIds(page)).length); // a dot for every capital in the region
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await openExplore(page);
  expect(await exploreState(page)).toEqual({ open: true, region: 'europe', selected: null, names: false, capitals: true });
  await expect(page.locator('#explore-rows [data-row="capitals"] .row-value')).toHaveText('On');
});

test('Back returns to Pick a topic; Esc goes Back too; the map is cleared', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  await setExplore(page, 'region', 'africa');
  await page.locator('#explore-back').click();
  await expect(page.locator('#start-overlay')).toBeVisible();
  await expect(page.locator('#explore-dock')).toBeHidden();
  await expect(page.locator('#map .world:first-of-type .countries [data-outside]')).toHaveCount(0);
  expect((await exploreState(page)).open).toBe(false);
  await openExplore(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#start-overlay')).toBeVisible();
});

test('exploring records nothing and leaves a saved game alone', async ({ page }) => {
  await openGame(page);
  const save = { v: 1, savedAt: new Date().toISOString(), seed: 42, settings: { mode: 'find', region: 'europe', count: 10 }, elapsedMs: 0, game: { order: ['FRA', 'DEU'], index: 0, misses: 0, phase: 'asking', log: [] } };
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, save]);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(page.locator('#start-saved-strip')).toBeVisible();
  const before = await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY);
  await openExplore(page);
  await setExplore(page, 'region', 'europe');
  await exploreSelect(page, 'FRA');
  await page.locator('#explore-back').click();
  expect(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)).toBe(before);
  expect(await page.evaluate(() => localStorage.getItem('geogame.v1.stats'))).toBeNull();
  await expect(page.locator('#start-saved-strip')).toBeVisible();
});

test('four tiles and the saved-game strip fit 1280 × 720', async ({ page }) => {
  await openGame(page);
  const save = { v: 1, savedAt: new Date().toISOString(), seed: 42, settings: { mode: 'find', region: 'europe', count: 10 }, elapsedMs: 0, game: { order: ['FRA', 'DEU'], index: 0, misses: 0, phase: 'asking', log: [] } };
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, save]);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  const card = await page.locator('.topic-card').boundingBox();
  expect(card.y).toBeGreaterThanOrEqual(0);
  expect(card.y + card.height).toBeLessThanOrEqual(720.5);
  expect(card.x + card.width).toBeLessThanOrEqual(1280.5);
  for (const t of await page.locator('.topic-tile').all()) { const b = await t.boundingBox(); expect(b.y + b.height).toBeLessThanOrEqual(card.y + card.height); }
  await expect(page.locator('#start-saved-strip')).toBeVisible();
});
