// The first step of the start flow: "What shall we practise?" and its four tiles (three topics and Explore).
import { test, expect, openGame, openSetup, backToTopics, play, injectSave, injectStats, freshRound } from './helpers.mjs';

const TOPICS = [
  { id: 'countries', name: 'Countries', ways: '2 ways to play' },
  { id: 'flags', name: 'Flags', ways: '3 ways to play' },
  { id: 'capitals', name: 'Capitals', ways: '2 ways to play' },
];

test('page loads with the topic overlay: a heading, a Stats button and four tiles', async ({ page }) => {
  await openGame(page);
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('#start-title')).toHaveText('What shall we practise?');
  await expect(page.locator('#start-stats')).toBeVisible();
  await expect(page.locator('.topic-tile')).toHaveCount(4);
  await expect(page.locator('#setup-dock')).toBeHidden();
  await expect(page.locator('#start-saved-strip')).toBeHidden(); // no saved game
});

test('each tile is a real button with its name, a blurb and "N ways to play · Not played yet"', async ({ page }) => {
  await openGame(page);
  for (const t of TOPICS) {
    const tile = page.locator(`.topic-tile[data-topic="${t.id}"]`);
    expect(await tile.evaluate((e) => e.tagName)).toBe('BUTTON');
    await expect(tile.locator('.topic-name')).toHaveText(t.name);
    await expect(tile.locator('.topic-blurb')).not.toBeEmpty();
    await expect(tile.locator('.topic-best')).toHaveText(`${t.ways} · Not played yet`);
  }
});

test('the four tiles sit in a row on a desktop screen, with the map still behind the scrim', async ({ page }) => {
  await openGame(page);
  const boxes = await page.locator('.topic-tile').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  expect(Math.abs(boxes[0].y - boxes[1].y)).toBeLessThan(2);
  expect(Math.abs(boxes[1].y - boxes[2].y)).toBeLessThan(2);
  expect(Math.abs(boxes[2].y - boxes[3].y)).toBeLessThan(2);
  expect(boxes[3].x).toBeGreaterThan(boxes[2].x + boxes[2].width - 2);
  expect(boxes[1].x).toBeGreaterThan(boxes[0].x + boxes[0].width - 2);
  expect(boxes[2].x).toBeGreaterThan(boxes[1].x + boxes[1].width - 2);
  for (const b of boxes) expect(b.height).toBeGreaterThan(120);
  await expect(page.locator('#map .countries [data-id]').first()).toBeAttached();
});

test('the Explore tile is the fourth, with its blurb and no best line', async ({ page }) => {
  await openGame(page);
  const tile = page.locator('.topic-tile').nth(3);
  await expect(tile).toHaveAttribute('data-topic', 'explore');
  await expect(tile.locator('.topic-name')).toHaveText('Explore');
  await expect(tile.locator('.topic-blurb')).toHaveText('Browse the map at your own pace');
  await expect(tile.locator('.topic-best')).toHaveCount(0);
});

test('a tile shows the best across the topic\'s modes for the remembered options', async ({ page }) => {
  // Remembered options: World, all countries, 3 tries (the defaults). Flags has two bests; the better one is shown.
  await injectStats(page, { bests: {
    'flag-pick|medium|world|all|3': { found: 150, total: 198, firstTry: 100, timeMs: 1, date: '2026-11-28T18:15:00Z', line: 'x' },
    'flag-name|-|world|all|3': { found: 180, total: 198, firstTry: 120, timeMs: 1, date: '2026-11-28T18:15:00Z', line: 'x' },
    'find|-|world|all|3': { found: 190, total: 198, firstTry: 100, timeMs: 1, date: '2026-11-28T18:15:00Z', line: 'x' },
  } });
  await openGame(page);
  await expect(page.locator('.topic-tile[data-topic="flags"] .topic-best')).toHaveText('3 ways to play · Best 180 / 198');
  await expect(page.locator('.topic-tile[data-topic="countries"] .topic-best')).toHaveText('2 ways to play · Best 190 / 198');
  await expect(page.locator('.topic-tile[data-topic="capitals"] .topic-best')).toHaveText('2 ways to play · Not played yet');
});

const SAVE = {
  settings: { mode: 'flag-name', level: 'medium', maxTries: 3, timer: true, count: 10, region: 'europe', showFlags: true, showNames: true, countdown: 0, flagHint: false },
  game: { ...freshRound(['FRA', 'DEU', 'ITA', 'ESP']), index: 1, log: [['FRA', 'found', 1]] },
};

test('a saved game shows a strip with Continue and New game; Continue resumes it', async ({ page }) => {
  await openGame(page);
  await injectSave(page, SAVE);
  await expect(page.locator('#start-saved')).toHaveText('Saved game: Flags · Find it · Europe — 1 of 4');
  await expect(page.locator('#start-continue')).toBeVisible();
  await expect(page.locator('#start-new')).toBeVisible();
  await page.locator('#start-continue').click();
  await expect(page.locator('#game-panel')).toBeVisible();
  await expect(page.locator('#start-overlay')).toBeHidden();
  expect(await page.evaluate(() => window.__geogame.settings())).toContain('Name the flag');
});

test('New game from the strip starts a fresh game with the remembered options and drops the save', async ({ page }) => {
  await openGame(page);
  await injectSave(page, SAVE);
  await page.locator('#start-new').click();
  await expect(page.locator('#game-panel')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('geogame.v1.game'))).not.toContain('"index":1');
});

test('Play in the dock replaces a saved game, and the tiles stay usable beside the strip', async ({ page }) => {
  await openGame(page);
  await injectSave(page, SAVE);
  await openSetup(page, 'countries');
  await play(page);
  await expect(page.locator('#game-panel')).toBeVisible();
  expect(await page.evaluate(() => window.__geogame.settings())).toContain('Find the country');
});
