import { test, expect, openGame, openExplore, openExploreMenu, exploreState, exploreSelect, setExplore, gameIds, viewBox } from './helpers.mjs';

// M22: Explore, a no-pressure way to browse the map.
const SAVE_KEY = 'geogame.v1.game';

test('the Explore tile opens Explore with nothing over the map: a Back chip and an options button only', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  await expect(page.locator('#start-overlay')).toBeHidden();
  await expect(page.locator('#explore-top')).toContainText('Explore');
  await expect(page.locator('#explore-dock')).toBeHidden(); // the bottom pane only appears with a country card
  await expect(page.locator('#explore-menu')).toBeHidden();
  await expect(page.locator('#explore-btn')).toBeVisible();
  await expect(page.locator('#game-panel')).toBeHidden();
  await expect(page.locator('#pause-btn')).toBeHidden();
  await expect(page.locator('#start-play')).toBeHidden();
  await openExploreMenu(page); // the three options sit together in one small menu beside the map buttons
  await expect(page.locator('#explore-region')).toHaveValue('');
  await expect(page.locator('#explore-menu fieldset', { hasText: 'Country names' }).locator('input:checked')).toHaveValue('on');
  await expect(page.locator('#explore-menu fieldset', { hasText: 'Capital dots' }).locator('input:checked')).toHaveValue('off');
  await page.keyboard.press('Escape');
  await expect(page.locator('#explore-menu')).toBeHidden();
  await expect(page.locator('#explore-top')).toBeVisible(); // the first Esc only closed the menu
  expect(await exploreState(page)).toEqual({ open: true, region: null, selected: null, names: true, capitals: false });
  await expect(page.locator('#map .labels text:not([style*="none"])').first()).toBeAttached(); // names are on
});

test('Region works as in games: greys the rest, frames the region, and is apart from the game Region', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  const world = await viewBox(page);
  await setExplore(page, 'region', 'europe');
  await openExploreMenu(page);
  await expect(page.locator('#explore-region')).toHaveValue('europe');
  await page.keyboard.press('Escape');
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
  await openExploreMenu(page);
  await expect(page.locator('#explore-menu fieldset', { hasText: 'Capital dots' }).locator('input:checked')).toHaveValue('on');
});

test('Back returns to Pick a topic; Esc goes Back too; the map is cleared', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  await setExplore(page, 'region', 'africa');
  await page.locator('#explore-back').click();
  await expect(page.locator('#start-overlay')).toBeVisible();
  await expect(page.locator('#explore-top')).toBeHidden();
  await expect(page.locator('#explore-btn')).toBeHidden();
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

// --- the card ---
import { clickCountry, clickCountryBox, clickOcean } from './helpers.mjs';
const card = (page) => page.locator('#explore-card');

test('clicking France shows its card: flag, name, capital with its dot, region and nearby; the camera stays', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  await setExplore(page, 'region', 'europe');
  const before = await viewBox(page);
  await clickCountry(page, 'FRA');
  await expect(card(page)).toBeVisible();
  await expect(card(page).locator('.ex-name')).toHaveText('France');
  await expect(card(page).locator('img.ex-flag')).toHaveAttribute('alt', 'Flag of France');
  await expect(card(page).locator('dd', { hasText: 'Paris' })).toBeVisible();
  await expect(card(page)).toContainText('Western Europe · Europe');
  await expect(card(page).locator('.ex-chip')).toHaveCount(4);
  await expect(page.locator('#map [data-target]').first()).toHaveAttribute('data-id', 'FRA');
  await expect(page.locator('#map .world:first-of-type .capital-markers .capital-dot')).toHaveCount(1); // its capital, whatever the Capital dots row says
  expect(await exploreState(page)).toMatchObject({ selected: 'FRA' });
  expect(await viewBox(page)).toEqual(before);
});

test('Also called shows the other names when a country has them', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  await exploreSelect(page, 'USA');
  await expect(card(page).locator('dt', { hasText: 'Also called' })).toBeVisible();
  await exploreSelect(page, 'FRA');
  await expect(card(page).locator('dd', { hasText: 'Paris' })).toBeVisible();
});

test('Nearby buttons open that country\'s card and the camera flies to it', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  await setExplore(page, 'region', 'europe');
  await exploreSelect(page, 'FRA');
  const before = await viewBox(page);
  const chip = card(page).locator('.ex-chip').first();
  const id = await chip.getAttribute('data-id');
  const name = await chip.textContent();
  await chip.click();
  await expect(card(page).locator('.ex-name')).toHaveText(name);
  expect((await exploreState(page)).selected).toBe(id);
  expect(await viewBox(page)).not.toEqual(before);
  await expect(page.locator('#map [data-target]').first()).toHaveAttribute('data-id', id);
});

test('clicking another country swaps the card; the sea and × close it; greyed countries do nothing', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  await setExplore(page, 'region', 'europe');
  await clickCountry(page, 'FRA');
  await clickCountry(page, 'DEU');
  await expect(card(page).locator('.ex-name')).toHaveText('Germany');
  await clickCountryBox(page, 'BRA'); // greyed: nothing happens
  expect((await exploreState(page)).selected).toBe('DEU');
  await clickOcean(page);
  await expect(card(page)).toBeHidden();
  expect((await exploreState(page)).selected).toBeNull();
  await expect(page.locator('#map [data-target]')).toHaveCount(0);
  await expect(page.locator('#map .world:first-of-type .capital-markers .capital-dot')).toHaveCount(0);
  await clickCountry(page, 'FRA');
  await card(page).getByRole('button', { name: 'Close' }).click();
  await expect(card(page)).toBeHidden();
});

test('changing Region closes a card whose country is now outside', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  await exploreSelect(page, 'FRA');
  await setExplore(page, 'region', 'africa');
  await expect(card(page)).toBeHidden();
  expect((await exploreState(page)).selected).toBeNull();
  expect(await exploreSelect(page, 'FRA')).toBe(false); // outside
});

test('Esc closes the card first, then goes Back', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  await exploreSelect(page, 'FRA');
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expect(page.locator('#explore-dock')).toBeHidden(); // the card's pane goes with the card
  await expect(page.locator('#explore-top')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#start-overlay')).toBeVisible();
});

test('Play {region} sets the game Region and opens Pick a topic; a saved game survives', async ({ page }) => {
  await openGame(page);
  const save = { v: 1, savedAt: new Date().toISOString(), seed: 42, settings: { mode: 'find', region: 'europe', count: 10 }, elapsedMs: 0, game: { order: ['FRA', 'DEU'], index: 0, misses: 0, phase: 'asking', log: [] } };
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, save]);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  const saved = await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY);
  await openExplore(page);
  await exploreSelect(page, 'KEN');
  await expect(card(page).locator('.ex-play')).toHaveText('Play Eastern Africa');
  await card(page).locator('.ex-play').click();
  await expect(page.locator('#start-overlay')).toBeVisible();
  await expect(page.locator('#explore-top')).toBeHidden();
  await expect(page.locator('#start-saved-strip')).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)).toBe(saved);
  await page.locator('.topic-tile[data-topic="countries"]').click();
  await expect(page.locator('#setup-rows [data-row="region"] .row-value')).toHaveText('Eastern Africa');
});
