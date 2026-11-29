import { test, expect, openGame, startGame, clickOcean, clickCountry, target } from './helpers.mjs';

// The terrain background (an experiment): a relief picture on a canvas behind the outlines, drawn from a tile pyramid, switched in the globe popover.
const canvas = (page) => page.locator('#terrain-canvas');
const SET = { standard: 'standard', light: 'light', plain: 'plain' };
async function setBackground(page, value) {
  if (!(await page.locator('#map-popover').isVisible())) await page.locator('#map-btn').click();
  await page.locator('#map-popover select[id$="-background"]').selectOption(SET[value]);
}
// The tiles the page asks for: [{ folder, z, x, y }].
function watchTiles(page) {
  const tiles = [];
  page.on('request', (r) => { const m = /\/terrain\/([a-z-]+)\/(\d+)\/(\d+)\/(\d+)\.webp$/.exec(r.url()); if (m) tiles.push({ folder: m[1], z: +m[2], x: +m[3], y: +m[4] }); });
  return tiles;
}
const zoomIn = async (page, n) => { for (let i = 0; i < n; i++) await page.locator('#zoom-in').click(); await page.waitForTimeout(600); };
// Does the canvas have picture on it?
const painted = (page) => page.evaluate(() => { const c = document.getElementById('terrain-canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4000) if (d[i] > 0) return true; return false; });

test('off by default and nothing is fetched; the Background choice draws the relief on the canvas and takes it away again', async ({ page }) => {
  const tiles = watchTiles(page);
  await openGame(page);
  await expect(canvas(page)).toBeHidden();
  await expect(page.locator('#map')).not.toHaveClass(/terrain/);
  expect(tiles).toEqual([]);
  await setBackground(page, 'standard');
  await expect(canvas(page)).toBeVisible();
  await expect(page.locator('#map')).toHaveClass(/terrain/);
  await expect.poll(() => painted(page)).toBe(true);
  expect(tiles.some((t) => t.folder === 'winkel-tripel' && t.z === 0 && t.x === 0 && t.y === 0)).toBe(true);
  await setBackground(page, 'plain');
  await expect(canvas(page)).toBeHidden();
  await expect(page.locator('#map')).not.toHaveClass(/terrain/);
});

test('only the tiles on screen are fetched, finer ones as you zoom in, and standard goes one level finer than light', async ({ page }) => {
  const tiles = watchTiles(page);
  await openGame(page);
  await setBackground(page, 'standard');
  await expect.poll(() => painted(page)).toBe(true);
  const wide = tiles.length;
  expect(wide).toBeLessThan(40); // the coarse levels, not the whole pyramid (hundreds of tiles)
  await zoomIn(page, 14);
  expect(Math.max(...tiles.map((t) => t.z))).toBe(5); // the finest level
  expect(tiles.length).toBeLessThan(400); // a few dozen of the 850, never the pyramid
  const light = [];
  const page2 = await page.context().newPage();
  page2.on('request', (r) => { const m = /\/terrain\/[a-z-]+\/(\d+)\//.exec(r.url()); if (m) light.push(+m[1]); });
  await page2.addInitScript(() => localStorage.setItem('geogame.v1.prefs', JSON.stringify({ v: 1, settings: {}, map: { projection: 'winkel-tripel', centre: null, terrain: 'light' } })));
  await openGame(page2);
  await expect.poll(async () => page2.evaluate(() => { const c = document.getElementById('terrain-canvas'); return c.width; })).toBeGreaterThan(0);
  for (let i = 0; i < 14; i++) await page2.locator('#zoom-in').click();
  await page2.waitForTimeout(600);
  expect(Math.max(...light)).toBe(4); // one level coarser than standard
  await page2.close();
});

test('light draws at a pixel ratio of 1: a quarter of the pixels on a retina screen', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 500 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('geogame.v1.prefs', JSON.stringify({ v: 1, settings: {}, map: { projection: 'winkel-tripel', centre: null, terrain: 'light' } })));
  await openGame(page);
  await expect.poll(() => canvas(page).evaluate((c) => c.width)).toBe(800);
  await setBackground(page, 'standard');
  await expect.poll(() => canvas(page).evaluate((c) => c.width)).toBe(1600);
  await ctx.close();
});

test('the tiles follow the projection and centre, and the choice is remembered', async ({ page }) => {
  const tiles = watchTiles(page);
  await openGame(page);
  await setBackground(page, 'standard');
  await page.locator('#map-popover select[id$="-projection"]').selectOption('mercator');
  await expect.poll(() => tiles.some((t) => t.folder === 'mercator')).toBe(true);
  await page.locator('#map-popover select[id$="-centre"]').selectOption('pacific');
  await expect.poll(() => tiles.some((t) => t.folder === 'mercator-pacific')).toBe(true);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(canvas(page)).toBeVisible();
  await expect.poll(() => tiles.filter((t) => t.folder === 'mercator-pacific').length).toBeGreaterThan(1);
  await expect.poll(() => painted(page)).toBe(true);
});

test('every projection and centre has its pyramid, to level 5: the first and the last tile of each level exist', async ({ page }) => {
  await openGame(page);
  for (const name of ['mercator', 'mercator-pacific', 'winkel-tripel', 'winkel-tripel-pacific']) {
    for (const z of [0, 2, 5]) {
      for (const [x, y] of [[0, 0], [2 ** z - 1, 0]]) {
        const url = await page.evaluate((path) => new URL(`../terrain/${path}`, document.querySelector('script[type="module"][src$="js/main.js"]').src).href, `${name}/${z}/${x}/${y}.webp`); // (a build keeps it in dist/<version>/)
        const r = await page.request.get(url);
        expect(r.status(), `${name}/${z}/${x}/${y}`).toBe(200);
        expect(r.headers()['content-type']).toBe('image/webp');
      }
    }
  }
});

test('the picture is behind the map and never takes clicks: the sea is still the sea and a game plays as before', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('geogame.v1.prefs', JSON.stringify({ v: 1, settings: {}, map: { projection: 'winkel-tripel', centre: null, terrain: 'standard' } })));
  await startGame(page, { mode: 'find' });
  await expect(canvas(page)).toBeVisible();
  const t = await target(page);
  await clickOcean(page); // finds a point where the map itself is on top: the canvas is not in the way
  await expect(page.locator('#gp-tries')).toHaveAttribute('aria-label', '3 tries left'); // a click on the sea costs nothing
  await clickCountry(page, t.id);
  await expect(page.locator('#gp-counts')).toContainText('1 / 10 found');
});

test('nothing paints the sea over the canvas: the body is transparent, so the picture is really on screen', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('geogame.v1.prefs', JSON.stringify({ v: 1, settings: {}, map: { projection: 'winkel-tripel', centre: null, terrain: 'standard' } })));
  await openGame(page);
  await expect.poll(() => painted(page)).toBe(true);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
  // A patch of the screen where the canvas has land: the page shows the canvas's colour there, not the flat sea colour.
  const sea = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ocean').trim());
  expect(sea).toBeTruthy();
  const shot = await page.screenshot({ clip: { x: 300, y: 40, width: 600, height: 120 } });
  const flat = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  expect(flat).not.toBe('rgba(0, 0, 0, 0)');
  expect(shot.length).toBeGreaterThan(4000); // a flat colour compresses to a tiny PNG; a relief picture doesn't
});
