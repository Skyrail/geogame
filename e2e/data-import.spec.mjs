import { readFile } from 'node:fs/promises';
import { test, expect, openSetup, backToTopics, openGame, chooseSettings, play, injectStats, target, answerCorrectly } from './helpers.mjs';

const KEY = { game: 'geogame.v1.game', prefs: 'geogame.v1.prefs', stats: 'geogame.v1.stats' };
const entry = (o) => ({ date: '2026-11-28T18:15:00Z', line: 'LINE', mode: 'name', kind: 'game', found: 10, total: 10, firstTry: 9, missed: 0, timeMs: null, endedEarly: false, best: false, ...o });
const best = (o) => ({ found: 10, total: 10, firstTry: 9, timeMs: null, date: '2026-11-28T18:15:00Z', line: 'LINE', ...o });
// Stats with a best for the options the export is made with (Name the capital, easy, Europe, 10, 3 tries).
const KEYED = 'capital-name|easy|europe|10|3';
const STATS = { bests: { [KEYED]: best({ firstTry: 9 }) }, history: [entry({ line: 'A', date: '2026-11-20T10:00:00Z' })], countries: { find: { FRA: [5, 3, 0] } } };
const stats = (page) => page.locator('#start-stats');
const readKey = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);

// Makes a real export from a browser with stats, a saved game and chosen options; returns the file's text.
async function makeExport(browser, { statsData = STATS, saved = true } = {}) {
  const page = await (await browser.newContext()).newPage();
  if (statsData) await injectStats(page, statsData);
  await openGame(page);
  await chooseSettings(page, { mode: 'capital-name', level: 'easy', region: 'europe', count: 10, tries: 3, timer: false });
  if (saved) {
    await play(page);
    await answerCorrectly(page, { mode: 'capital-name', level: 'easy' });
    await page.reload();
    await page.waitForFunction(() => window.__geogame);
  }
  await stats(page).click();
  const wait = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export everything' }).click();
  const text = await readFile(await (await wait).path(), 'utf8');
  await page.context().close();
  return text;
}

const upload = (page, text, name = 'geogame.json') => page.locator('#data-file').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
const message = (page) => page.locator('#data-message');
async function openStats(page) { await stats(page).click(); await expect(page.locator('#stats-overlay')).toBeVisible(); }
async function fresh(browser) { const page = await (await browser.newContext()).newPage(); await openGame(page); return page; }

test('a fresh browser imports everything: Continue, the Best line and the remembered options appear without a reload', async ({ browser }) => {
  const text = await makeExport(browser);
  const page = await fresh(browser);
  await openStats(page);
  await upload(page, text);
  await expect(page.locator('#data-summary li').nth(0)).toHaveText('Stats: 1 game, 1 best');
  await expect(page.locator('#data-summary li').nth(1)).toHaveText(/^Saved game: Name the capital \(easy\), 1 of 10$/);
  await expect(page.locator('#data-summary li').nth(2)).toHaveText('Settings');
  await page.getByRole('button', { name: 'Import', exact: true }).click(); // nothing here yet, so nothing to choose
  await expect(message(page)).toHaveText('Imported: stats, settings, saved game');
  await page.keyboard.press('Escape');
  await expect(page.locator('#start-continue')).toBeVisible();
  await expect(page.locator('#start-saved')).toContainText('Saved game: Capitals · Name it · Europe — 1 of 10');
  await openSetup(page, 'capitals');
  await expect(page.locator('#setup-rows [data-row="level"] .row-value')).toHaveText('Easy');
  await expect(page.locator('#setup-rows [data-row="region"] .row-value')).toHaveText('Europe');
  await expect(page.locator('#setup-rows [data-row="clock"] .row-value')).toHaveText('Off');
  await expect(page.locator('#start-best')).toContainText('Best: 10 / 10 · 9 first try');
  await backToTopics(page);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('#game-panel')).toBeVisible();
  expect((await target(page)).capital).toBeTruthy();
  await page.context().close();
});

test('files that are not ours are refused with a message and change nothing', async ({ browser }) => {
  const good = JSON.parse(await makeExport(browser));
  const cases = [
    ['not JSON', '{nope', "That file isn't valid JSON"],
    ['an array', '[1,2]', "That isn't a Geogame export"],
    ['wrong app', JSON.stringify({ ...good, app: 'other' }), "That isn't a Geogame export"],
    ['wrong version', JSON.stringify({ ...good, v: 2 }), 'This file is from a different version of the game'],
    ['an empty object', '{}', "That isn't a Geogame export"],
    ['nothing inside', JSON.stringify({ app: 'geogame', v: 1, kind: 'everything', exportedAt: good.exportedAt }), "There's nothing usable in that file"],
  ];
  const page = await fresh(browser);
  await openStats(page);
  for (const [label, text, error] of cases) {
    await upload(page, text);
    await expect(message(page), label).toHaveText(error);
    await expect(page.locator('#data-import-card')).toBeHidden();
  }
  for (const k of Object.values(KEY)) expect(await readKey(page, k), k).toBeNull();
  await page.context().close();
});

test('an unknown-mode game is left out and named, while the stats still import', async ({ browser }) => {
  const good = JSON.parse(await makeExport(browser));
  good.game.settings.mode = 'capital-xyz';
  const page = await fresh(browser);
  await openStats(page);
  await upload(page, JSON.stringify(good));
  await expect(page.locator('#data-left')).toHaveText('Left out: saved game (unknown mode "capital-xyz")');
  await expect(page.locator('#data-summary li').filter({ hasText: 'Saved game' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(message(page)).toHaveText('Imported: stats, settings');
  expect(await readKey(page, KEY.game)).toBeNull();
  expect(await readKey(page, KEY.stats)).not.toBeNull();
  await page.context().close();
});

test('a game that Continue could not restore is never imported', async ({ browser }) => {
  const good = JSON.parse(await makeExport(browser));
  good.game.game.order = ['XXX', 'YYY']; // not countries
  const page = await fresh(browser);
  await openStats(page);
  await upload(page, JSON.stringify(good));
  await expect(page.locator('#data-left')).toContainText("saved game (it can't be resumed with this version)");
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  expect(await readKey(page, KEY.game)).toBeNull();
  await page.context().close();
});

test('Cancel changes nothing', async ({ browser }) => {
  const text = await makeExport(browser);
  const page = await fresh(browser);
  await openStats(page);
  await upload(page, text);
  await expect(page.locator('#data-import-card')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('#data-import-card')).toBeHidden();
  for (const k of Object.values(KEY)) expect(await readKey(page, k), k).toBeNull();
  await page.context().close();
});

test('with stats here the card offers Replace and Merge; Merge keeps the better best and adds the counts', async ({ browser }) => {
  const text = await makeExport(browser); // best firstTry 9, FRA [5, 3, 0], one game 'A'
  const page = await (await browser.newContext()).newPage();
  await injectStats(page, { bests: { [KEYED]: best({ firstTry: 7 }) }, history: [entry({ line: 'B', date: '2026-11-21T10:00:00Z' })], countries: { find: { FRA: [2, 1, 1] } } });
  await openGame(page);
  await openStats(page);
  await upload(page, text);
  await expect(page.getByRole('button', { name: 'Merge' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Replace', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Merge' }).click();
  await expect(message(page)).toHaveText('Imported: stats (merged), settings, saved game');
  await expect(page.locator('#stats-bests li').first()).toContainText('9 first try'); // the better one
  await expect(page.locator('#stats-recent li')).toHaveCount(2);
  await expect(page.locator('#stats-missed li').first()).toContainText('missed 4 of 7 · shaky 1');
  await page.context().close();
});

test('Replace needs a second click and then replaces the stats', async ({ browser }) => {
  const text = await makeExport(browser);
  const page = await (await browser.newContext()).newPage();
  await injectStats(page, { bests: { [KEYED]: best({ firstTry: 7 }) }, history: [entry({ line: 'B' })], countries: {} });
  await openGame(page);
  await openStats(page);
  await upload(page, text);
  await page.getByRole('button', { name: 'Replace', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Really replace?' })).toBeVisible();
  expect(await readKey(page, KEY.game)).toBeNull(); // one click changed nothing
  await page.getByRole('button', { name: 'Really replace?' }).click();
  await expect(message(page)).toContainText('Imported: stats, settings');
  await expect(page.locator('#stats-bests li').first()).toContainText('9 first try');
  await expect(page.locator('#stats-recent li')).toHaveCount(1);
  await page.context().close();
});

test('a saved game here and one in the file: Keep keeps yours, Replace (two clicks) swaps it', async ({ browser }) => {
  const text = await makeExport(browser, { statsData: null });
  const page = await (await browser.newContext()).newPage();
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe', count: 20, tries: 3, timer: false });
  await play(page);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  const mine = await readKey(page, KEY.game);
  await openStats(page);
  await upload(page, text);
  await expect(page.locator('#data-choices')).toContainText('Replace Find the country, 0 of 20 (saved here) with Name the capital (easy), 1 of 10 (from the file)?');
  await page.getByRole('button', { name: 'Keep my saved game' }).click();
  await expect(message(page)).toHaveText('Imported: settings');
  expect(await readKey(page, KEY.game)).toBe(mine);
  await upload(page, text);
  await page.getByRole('button', { name: 'Replace saved game' }).click();
  expect(await readKey(page, KEY.game)).toBe(mine); // one click is not enough
  await page.getByRole('button', { name: 'Really replace?' }).click();
  await expect(message(page)).toContainText('saved game');
  expect(await readKey(page, KEY.game)).not.toBe(mine);
  await page.keyboard.press('Escape');
  await expect(page.locator('#start-saved')).toContainText('Capitals · Name it');
  await page.context().close();
});

test('a game-only file imported, then Continue resumes at the right question', async ({ browser }) => {
  const source = await (await browser.newContext()).newPage();
  await openGame(source);
  await chooseSettings(source, { mode: 'find', region: 'europe', count: 10, tries: 3, timer: false });
  await play(source);
  await answerCorrectly(source, { mode: 'find' });
  await answerCorrectly(source, { mode: 'find' });
  const expected = await target(source);
  await source.reload();
  await source.waitForFunction(() => window.__geogame);
  await stats(source).click();
  const wait = source.waitForEvent('download');
  await source.getByRole('button', { name: 'Export saved game' }).click();
  const text = await readFile(await (await wait).path(), 'utf8');
  await source.context().close();
  const page = await fresh(browser);
  await openStats(page);
  await upload(page, text);
  await expect(page.locator('#data-summary li').first()).toHaveText('Saved game: Find the country, 2 of 10');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Continue' }).click();
  expect(await target(page)).toEqual(expected);
  await page.context().close();
});

test('a file without stats leaves this browser\'s stats key untouched', async ({ browser }) => {
  const text = await makeExport(browser, { statsData: null });
  const page = await (await browser.newContext()).newPage();
  await injectStats(page, STATS);
  await openGame(page);
  const before = await readKey(page, KEY.stats);
  await openStats(page);
  await upload(page, text);
  await expect(page.locator('#data-summary li').filter({ hasText: 'Stats' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  expect(await readKey(page, KEY.stats)).toBe(before);
  await page.context().close();
});

test('Explore\'s options come in with the settings (M22), and a file without them leaves Explore as it was', async ({ browser }) => {
  const page = await fresh(browser);
  const file = (prefs) => JSON.stringify({ app: 'geogame', v: 1, kind: 'everything', exportedAt: '2026-11-29T10:00:00Z', prefs });
  await openStats(page);
  await upload(page, file({ settings: {}, explore: { region: 'asia', names: false, capitals: true } }));
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(message(page)).toHaveText('Imported: settings');
  await page.keyboard.press('Escape');
  await page.locator('.topic-tile[data-topic="explore"]').click();
  await page.locator('#explore-btn').click();
  await expect(page.locator('#explore-region')).toHaveValue('asia');
  await expect(page.locator('#explore-menu fieldset', { hasText: 'Country names' }).locator('input:checked')).toHaveValue('off');
  await expect(page.locator('#explore-menu fieldset', { hasText: 'Capital dots' }).locator('input:checked')).toHaveValue('on');
  await page.keyboard.press('Escape');
  await page.locator('#explore-back').click();
  await openStats(page);
  await upload(page, file({ settings: {} })); // an old file: no explore part
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.locator('.topic-tile[data-topic="explore"]').click();
  await page.locator('#explore-btn').click();
  await expect(page.locator('#explore-region')).toHaveValue('asia');
  await page.context().close();
});
