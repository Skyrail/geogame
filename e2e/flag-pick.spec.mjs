import { test, expect, openSetup, startGame, openGame, chooseSettings, play, target, choices, injectSave, freshRound, microEl, countryEl } from './helpers.mjs';

const flags = (page) => page.locator('#gp-flags button');
const tries = (page) => page.locator('#gp-tries');

test('the panel is wide', async ({ page }) => {
  await startGame(page, { mode: 'flag-pick', level: 'easy' });
  expect((await page.locator('#game-panel').boundingBox()).width).toBeGreaterThanOrEqual(400);
});

test('the map shows country names unless Country names on map is Off', async ({ page }) => {
  await startGame(page, { mode: 'flag-pick', level: 'easy' });
  await expect(page.locator('#map .labels text:visible').first()).toBeVisible();
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.locator('#pause-end').click();
  await page.locator('#pause-end').click();
  await page.getByRole('button', { name: 'Play again' }).click();
  await chooseSettings(page, { showNames: false });
  await play(page);
  await expect(page.locator('#map .labels text:visible')).toHaveCount(0);
});

test('Easy: four flags labelled Flag 1–4; keys pick; a wrong flag is disabled and its country flashes', async ({ page }) => {
  await startGame(page, { mode: 'flag-pick', level: 'easy' });
  await expect(flags(page)).toHaveCount(4);
  for (const n of [1, 2, 3, 4]) await expect(page.getByRole('button', { name: `Flag ${n}` })).toBeVisible();
  const t = await target(page);
  const opts = await choices(page);
  expect(opts).toHaveLength(4);
  const wrongIdx = opts.findIndex((c) => c.id !== t.id);
  await page.keyboard.press(String(wrongIdx + 1));
  await expect(flags(page).nth(wrongIdx)).toBeDisabled();
  await expect(countryEl(page, opts[wrongIdx].id)).toHaveAttribute('data-state', 'wrong');
  await expect(page.locator('#gp-message')).toContainText(`That's ${opts[wrongIdx].name}`);
  await expect(tries(page)).toHaveAttribute('aria-label', '2 tries left');
  await page.keyboard.press(String(opts.findIndex((c) => c.id === t.id) + 1));
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'correct');
});

test('Hard: eight flags in a 4 × 2 grid, picked with keys 1–8', async ({ page }) => {
  await startGame(page, { mode: 'flag-pick', level: 'hard' });
  await expect(flags(page)).toHaveCount(8);
  const boxes = await flags(page).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; }));
  expect(new Set(boxes.map((b) => b[0])).size).toBe(4);
  expect(new Set(boxes.map((b) => b[1])).size).toBe(2);
  const t = await target(page);
  const opts = await choices(page);
  await page.keyboard.press(String(opts.findIndex((c) => c.id === t.id) + 1));
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'correct');
});

test('the same seed gives the same flag order twice', async ({ page }) => {
  await startGame(page, { mode: 'flag-pick', level: 'hard' });
  const first = (await choices(page)).map((c) => c.id);
  await page.reload(); // pagehide saved the game, so the card offers New game
  await page.waitForFunction(() => window.__geogame);
  await openSetup(page, 'flags');
  await play(page);
  expect((await choices(page)).map((c) => c.id)).toEqual(first);
});

test('Medium includes look-alikes (Romania with Chad or Andorra)', async ({ page }) => {
  await openGame(page);
  await injectSave(page, { settings: { mode: 'flag-pick', level: 'medium', region: 'europe' }, game: freshRound(['ROU', 'FRA', 'DEU']) });
  await page.getByRole('button', { name: 'Continue' }).click();
  expect((await target(page)).id).toBe('ROU');
  const ids = (await choices(page)).map((c) => c.id);
  expect(ids).toHaveLength(4);
  expect(ids.includes('TCD') || ids.includes('AND')).toBe(true);
});

test('a targeted Liechtenstein or San Marino ring is bold', async ({ page }) => {
  await openGame(page);
  await injectSave(page, { settings: { mode: 'flag-pick', level: 'easy', region: 'europe' }, game: freshRound(['LIE', 'SMR', 'DEU']) });
  await page.getByRole('button', { name: 'Continue' }).click();
  // The ring's width in screen px: the CSS width is in map units, scaled by --px (map units per px).
  const width = (id) => microEl(page, id).evaluate((el) => parseFloat(getComputedStyle(el).strokeWidth) / parseFloat(el.ownerSVGElement.style.getPropertyValue('--px')));
  expect((await target(page)).id).toBe('LIE');
  await expect(microEl(page, 'LIE')).toHaveAttribute('data-target', '');
  expect(await width('LIE')).toBeCloseTo(3, 1);
  expect(await width('SMR')).toBeLessThan(3); // not the target: the normal ring
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('button', { name: /Next/ }).click();
  await expect(microEl(page, 'SMR')).toHaveAttribute('data-target', '');
  expect(await width('SMR')).toBeCloseTo(3, 1);
});

test('Nepal\'s flag keeps its shape in the Hard grid', async ({ page }) => {
  await openGame(page);
  await injectSave(page, { settings: { mode: 'flag-pick', level: 'hard', region: 'southern-asia' }, game: freshRound(['NPL', 'IND', 'PAK']) });
  await page.getByRole('button', { name: 'Continue' }).click();
  expect((await target(page)).id).toBe('NPL');
  const img = page.locator('#gp-flags button[data-id="NPL"] img');
  await expect(img).toBeVisible();
  const info = await img.evaluate(async (el) => {
    await el.decode();
    const r = el.getBoundingClientRect();
    return { fit: getComputedStyle(el).objectFit, boxRatio: r.width / r.height, naturalRatio: el.naturalWidth / el.naturalHeight };
  });
  expect(info.fit).toBe('contain'); // letterboxed in the 3:2 box, never stretched
  expect(info.naturalRatio).toBeLessThan(1); // Nepal's flag is taller than wide
  expect(info.boxRatio).toBeGreaterThan(1);
});
