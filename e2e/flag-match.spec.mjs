import { test, expect, startGame as start, target, countryEl, countryPoint as point0, settingsLine, SAVE_KEY } from './helpers.mjs';

// M18: Match the flags (Europe, 10 countries, ?seed=42&debug).
const GAME = { mode: 'flag-match', region: 'europe', count: 10, tries: 3, timer: false };
// The ?debug panel covers the top-left of the map (Iceland), so hide it: these specs click every country.
const startGame = async (page, settings) => { await start(page, settings); await page.addStyleTag({ content: '.debug-panel { display: none !important; }' }); };
// The camera may still be settling after a reveal (it flies back on the next move), so look again for a moment.
async function countryPoint(page, id) {
  for (let i = 0; ; i++) {
    try { return await point0(page, id); } catch (e) { if (i > 30) throw e; await page.waitForTimeout(50); }
  }
}
const tray = (page) => page.evaluate(() => window.__geogame.tray());
const flag = (page, id) => page.locator(`#gp-tray button[data-id="${id}"]`);
const counts = (page) => page.locator('#gp-counts');
const tries = (page) => page.locator('#gp-tries');

async function drag(page, flagId, to) {
  const b = await flag(page, flagId).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 - 30, b.y + b.height / 2 + 30, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
}
// A different country that is in the region and clickable now.
const otherPoint = async (page, not) => {
  for (const id of ['DEU', 'ITA', 'ESP', 'POL', 'FRA', 'GBR', 'UKR', 'NOR', 'SWE', 'FIN']) {
    if (id === not) continue;
    try { return { id, ...(await countryPoint(page, id)) }; } catch { /* off screen or covered */ }
  }
  throw new Error('no other country on screen');
};

test('the tray shows 8 flags and the right flag dragged onto its country scores', async ({ page }) => {
  await startGame(page, GAME);
  const ids = await tray(page);
  expect(ids).toHaveLength(8);
  await expect(page.locator('#gp-tray button')).toHaveCount(8);
  const id = ids[3];
  await drag(page, id, await countryPoint(page, id));
  await expect(counts(page)).toContainText('1 / 10 found');
  await expect(countryEl(page, id)).toHaveAttribute('data-state', 'correct');
  const after = await tray(page);
  expect(after).not.toContain(id);
  expect(after).toHaveLength(8); // refilled
});

test('select a flag, then click its country', async ({ page }) => {
  await startGame(page, GAME);
  const [first, second] = await tray(page);
  await flag(page, second).click();
  await expect(flag(page, second)).toHaveAttribute('aria-pressed', 'true');
  expect((await target(page)).id).toBe(second);
  await page.mouse.click((await countryPoint(page, second)).x, (await countryPoint(page, second)).y);
  await expect(counts(page)).toContainText('1 / 10 found');
  await expect(countryEl(page, second)).toHaveAttribute('data-state', 'correct');
  expect(await tray(page)).toContain(first);
});

test('a map click with no flag selected is free', async ({ page }) => {
  await startGame(page, GAME);
  const [first] = await tray(page);
  const other = await otherPoint(page, first);
  await page.mouse.click(other.x, other.y);
  await expect(tries(page)).toHaveAttribute('aria-label', '3 tries left');
  await expect(counts(page)).toContainText('0 / 10 found');
});

test('a wrong drop costs that flag a try and says how far; each flag keeps its own tries', async ({ page }) => {
  await startGame(page, GAME);
  const [a, b] = await tray(page);
  const other = await otherPoint(page, a);
  await drag(page, a, other);
  await expect(page.locator('#gp-message')).toContainText('km');
  await expect(tries(page)).toHaveAttribute('aria-label', '2 tries left');
  await expect(counts(page)).toContainText('0 / 10 found');
  await flag(page, b).click();
  await expect(tries(page)).toHaveAttribute('aria-label', '3 tries left');
  await flag(page, a).click();
  await expect(tries(page)).toHaveAttribute('aria-label', '2 tries left');
});

test('free drops: off the map and the sea cost nothing, and the flag stays', async ({ page }) => {
  await startGame(page, GAME);
  const [a] = await tray(page);
  await drag(page, a, { x: 60, y: 600 }); // far from the panel and the countries: sea or grey land, never an answer
  await expect(tries(page)).toHaveAttribute('aria-label', '3 tries left');
  await drag(page, a, { x: 700, y: 30 }); // onto the game panel itself
  await expect(tries(page)).toHaveAttribute('aria-label', '3 tries left');
  expect(await tray(page)).toContain(a);
  await expect(counts(page)).toContainText('0 / 10 found');
});

test('Esc cancels a drag', async ({ page }) => {
  await startGame(page, GAME);
  const [a] = await tray(page);
  const b = await flag(page, a).boundingBox();
  const to = await countryPoint(page, a);
  await page.mouse.move(b.x + 10, b.y + 10);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await expect(page.locator('.gp-tray-ghost')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.gp-tray-ghost')).toHaveCount(0);
  await page.mouse.up();
  await expect(counts(page)).toContainText('0 / 10 found');
  await expect(page.locator('#pause-overlay')).toBeHidden();
});

test('running out of tries reveals the flag as missed and moves on; the camera stays put', async ({ page }) => {
  await startGame(page, GAME);
  const [a] = await tray(page);
  await flag(page, a).click();
  for (let i = 0; i < 3; i++) {
    const other = await otherPoint(page, a);
    await page.mouse.click(other.x, other.y);
  }
  const vb = await page.locator('#map').getAttribute('viewBox');
  await expect(countryEl(page, a)).toHaveAttribute('data-state', 'missed');
  await expect(counts(page)).toContainText('1 missed');
  expect(await page.locator('#map').getAttribute('viewBox')).toBe(vb); // no zoom
  expect(await tray(page)).not.toContain(a);
  await expect(page.locator('#gp-message')).toContainText('Here is');
});

test('Skip resolves the selected flag (or the first) as missed', async ({ page }) => {
  await startGame(page, GAME);
  const [a, b] = await tray(page);
  await flag(page, b).click();
  await page.locator('#gp-skip').click();
  await expect(countryEl(page, b)).toHaveAttribute('data-state', 'missed');
  await page.locator('#gp-skip').click(); // nothing selected now: the first flag
  await expect(countryEl(page, a)).toHaveAttribute('data-state', 'missed');
  await expect(counts(page)).toContainText('2 missed');
});

test('the keyboard: arrows move between flags, Enter selects', async ({ page }) => {
  await startGame(page, GAME);
  const ids = await tray(page);
  await flag(page, ids[0]).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(flag(page, ids[1])).toHaveAttribute('aria-pressed', 'true');
  expect((await target(page)).id).toBe(ids[1]);
});

test('Continue after a reload keeps the tray, the tries and the selection', async ({ page }) => {
  await startGame(page, GAME);
  const [a, b, c] = await tray(page);
  await drag(page, a, await countryPoint(page, a));
  await drag(page, b, await otherPoint(page, b));
  await flag(page, c).click();
  const before = await tray(page);
  const save = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE_KEY);
  expect(save.settings.mode).toBe('flag-match');
  expect(save.game.selected).toBe(c);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await page.locator('#start-continue').click();
  expect(await tray(page)).toEqual(before);
  await expect(flag(page, c)).toHaveAttribute('aria-pressed', 'true');
  await expect(counts(page)).toContainText('1 / 10 found');
  await expect(countryEl(page, a)).toHaveAttribute('data-state', 'correct');
  await flag(page, b).click();
  await expect(tries(page)).toHaveAttribute('aria-label', '2 tries left');
});

test('plays to the end, the end screen lists the missed flag, and a review replays it', async ({ page }) => {
  await startGame(page, { ...GAME, count: 10 });
  await page.locator('#gp-skip').click(); // one missed
  for (let i = 0; i < 9; i++) {
    const [id] = await tray(page);
    await flag(page, id).click();
    const p = await countryPoint(page, id);
    await page.mouse.click(p.x, p.y);
  }
  await expect(page.locator('#end-panel')).toBeVisible();
  expect(await page.locator('#ep-summary').textContent()).toContain('9');
  const line = await page.locator('#ep-settings').textContent();
  expect(line).toContain('Match the flags');
  await expect(page.locator('#ep-lists li').first()).toBeVisible();
  await page.locator('#ep-review').click();
  await expect(page.locator('#gp-tray button')).toHaveCount(1);
  expect(await settingsLine(page)).toContain('Match the flags');
});
