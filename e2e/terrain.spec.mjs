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
  page.on('request', (r) => { const m = /\/terrain\/(?:[^/]+\/)?([a-z-]+)\/(\d+)\/(\d+)\/(\d+)\.webp$/.exec(r.url()); if (m) tiles.push({ folder: m[1], z: +m[2], x: +m[3], y: +m[4] }); });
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
  expect(Math.max(...tiles.map((t) => t.z))).toBe(6); // the finest level (Winkel Tripel has one more than Mercator)
  expect(tiles.length).toBeLessThan(400); // a few dozen of the 3 000, never the pyramid
  const light = [];
  const page2 = await page.context().newPage();
  page2.on('request', (r) => { const m = /\/terrain\/(?:[^/]+\/)?[a-z-]+\/(\d+)\/\d+\/\d+\.webp$/.exec(r.url()); if (m) light.push(+m[1]); });
  await page2.addInitScript(() => localStorage.setItem('geogame.v1.prefs', JSON.stringify({ v: 1, settings: {}, map: { projection: 'winkel-tripel', centre: null, terrain: 'light' } })));
  await openGame(page2);
  await expect.poll(async () => page2.evaluate(() => { const c = document.getElementById('terrain-canvas'); return c.width; })).toBeGreaterThan(0);
  for (let i = 0; i < 14; i++) await page2.locator('#zoom-in').click();
  await page2.waitForTimeout(600);
  expect(Math.max(...light)).toBe(5); // one level coarser than standard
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

// A tile's URL, found the way the game finds it (js/map/terrain.js): a build names the folder in a meta tag, outside the code's versioned
// folder (dist/terrain/<terrain-version>/); from source it is terrain/ beside the code.
const urlOf = (page, path) => page.evaluate((p) => {
  const meta = document.querySelector('meta[name="geogame-terrain"]');
  const root = meta ? new URL(meta.content, document.baseURI) : new URL('../terrain/', document.querySelector('script[type="module"][src$="js/main.js"]').src);
  return new URL(p, root).href;
}, path);

test('a build keeps the tiles outside the code folder, so a code release keeps their URLs', async ({ page }) => {
  test.skip(!process.env.E2E_DIST, 'only a build has the meta tag');
  await openGame(page);
  const url = await urlOf(page, 'winkel-tripel/0/0/0.webp');
  const main = await page.evaluate(() => document.querySelector('script[type="module"][src$="js/main.js"]').src);
  expect(url).toMatch(/\/geogame\/terrain\/[^/]+\/winkel-tripel\/0\/0\/0\.webp$/);
  expect(url.startsWith(new URL('..', main).href)).toBe(false); // not inside dist/<version>/
  expect((await page.request.get(url)).status()).toBe(200);
});

test('every projection and centre has its pyramid, to level 5: the first and the last tile of each level exist', async ({ page }) => {
  await openGame(page);
  for (const name of ['mercator', 'mercator-pacific', 'winkel-tripel', 'winkel-tripel-pacific']) {
    for (const z of [0, 2, 5]) {
      for (const [x, y] of [[0, 0], [2 ** z - 1, 0]]) {
        const r = await page.request.get(await urlOf(page, `${name}/${z}/${x}/${y}.webp`));
        expect(r.status(), `${name}/${z}/${x}/${y}`).toBe(200);
        expect(r.headers()['content-type']).toBe('image/webp');
      }
    }
  }
});

// The finest level is only built over countries: meta.json lists the tiles that exist, and the page never asks for one that isn't there.
test('level 6 exists only over land: meta.json lists it, a listed tile loads, a sea tile is not there, and Mercator has none', async ({ page }) => {
  await openGame(page);
  const meta = await (await page.request.get(await urlOf(page, 'winkel-tripel/meta.json'))).json();
  expect(meta.dense).toBe(5);
  const cols = Object.keys(meta.sparse[6]);
  const listed = cols.reduce((n, x) => n + meta.sparse[6][x].reduce((m, [a, b]) => m + b - a + 1, 0), 0);
  expect(listed).toBeGreaterThan(500);
  expect(listed).toBeLessThan(2560 * 0.7); // well under the 64 × 40 tiles of the level: the sea and the poles are left out
  const [x] = cols, [y0] = meta.sparse[6][x][0];
  expect((await page.request.get(await urlOf(page, `winkel-tripel/6/${x}/${y0}.webp`))).status()).toBe(200);
  expect((await page.request.get(await urlOf(page, 'winkel-tripel/6/0/0.webp'))).status()).toBe(404); // a polar corner
  expect((await page.request.get(await urlOf(page, 'mercator/meta.json'))).status()).toBe(404);
});

test('zooming right in asks only for tiles that exist: no failed tile requests', async ({ page }) => {
  const bad = [];
  page.on('response', (r) => { if (/\/terrain\//.test(r.url()) && r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  await page.addInitScript(() => localStorage.setItem('geogame.v1.prefs', JSON.stringify({ v: 1, settings: {}, map: { projection: 'winkel-tripel', centre: null, terrain: 'standard' } })));
  await openGame(page);
  await expect.poll(() => painted(page)).toBe(true);
  await page.locator('#start-overlay').evaluate((e) => { e.hidden = true; });
  const box = await page.locator('#map').boundingBox();
  for (const [fx, fy] of [[0.5, 0.3], [0.2, 0.9], [0.9, 0.5]]) { // over land, near the pole, over the sea
    await page.locator('#zoom-reset').click();
    await page.mouse.move(box.x + box.width * fx, box.y + box.height * fy);
    for (let i = 0; i < 22; i++) { await page.mouse.wheel(0, -300); await page.waitForTimeout(25); }
    await page.waitForTimeout(500);
  }
  expect(bad).toEqual([]);
});

test('panning at the finest zoom keeps loading the finest tiles, even once the cache is full (it once stuck on the coarse ones)', async ({ page }) => {
  const tiles = watchTiles(page);
  await page.addInitScript(() => localStorage.setItem('geogame.v1.prefs', JSON.stringify({ v: 1, settings: {}, map: { projection: 'winkel-tripel', centre: null, terrain: 'standard' } })));
  await openGame(page);
  await page.locator('#start-overlay').evaluate((e) => { e.hidden = true; });
  const box = await page.locator('#map').boundingBox();
  await page.mouse.move(box.x + box.width * 0.52, box.y + box.height * 0.55); // over Africa
  for (let i = 0; i < 45; i++) { await page.mouse.wheel(0, -300); await page.waitForTimeout(30); }
  await expect.poll(async () => (await page.evaluate(() => window.__geogame.terrain())).level).toBe(6);
  await page.waitForTimeout(800);
  const finest = () => tiles.filter((t) => t.z === 6).length;
  const before = finest();
  expect(before).toBeGreaterThan(5);
  // Travel across a lot of ground (a key press pans a little): far more tiles than the cache holds (160), so old ones are evicted as new
  // ones arrive. With the old bug the layer stopped asking for anything once 160 tiles were cached.
  for (let i = 0; i < 160; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(25); }
  await page.waitForTimeout(1000);
  expect(finest() - before).toBeGreaterThan(20);
  for (let i = 0; i < 60; i++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(25); }
  for (let i = 0; i < 320; i++) { await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(20); }
  await page.waitForTimeout(1500);
  expect(tiles.length).toBeGreaterThan(200); // more than the cache's 160: it has been turning over
  const s = await page.evaluate(() => window.__geogame.terrain());
  expect(s.level).toBe(6);
  expect(s.waiting).toBe(0);
  expect(s.failed).toBe(0);
  expect(s.cached).toBeLessThan(200);
  const s2 = await page.evaluate(() => window.__geogame.terrain());
  expect(s2.waiting).toBe(0);
  expect(s2.loading).toBe(0);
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

// Land that isn't a country (Greenland, Antarctica, the dependencies) is dimmed like the countries that are out of play, or its snow glares.
const fillOf = (page, id) => page.evaluate((i) => { const el = document.querySelector(`#map .world:first-of-type .territories [data-id="${i}"]`); const cs = getComputedStyle(el); return { fill: cs.fill, opacity: Number(cs.fillOpacity), display: cs.display, stroke: cs.stroke }; }, id);
test('with a region, the scenery is dimmed like the countries out of play; with none it is left bright; the plain map never shows Antarctica', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('geogame.v1.prefs', JSON.stringify({ v: 1, settings: {}, map: { projection: 'winkel-tripel', centre: null, terrain: 'standard' } })));
  await startGame(page, { mode: 'find', region: 'europe', count: 10 });
  await expect(page.locator('#map')).toHaveClass(/regional/);
  const out = await page.evaluate(() => { const c = document.querySelector('#map .world:first-of-type .countries [data-outside]'); const cs = getComputedStyle(c); return { fill: cs.fill, opacity: Number(cs.fillOpacity) }; });
  for (const id of ['GRL', 'ATA']) {
    const t = await fillOf(page, id);
    expect(t.fill, id).toBe(out.fill);          // the same dark veil as an out-of-play country
    expect(t.opacity, id).toBe(out.opacity);
    expect(t.display, id).not.toBe('none');
  }
  expect((await fillOf(page, 'ATA')).stroke).toBe('none'); // its outline would trace the edge of the world
  // No region: nothing is out of play, so nothing is dimmed.
  await page.evaluate(() => document.getElementById('pause-btn').click());
  await page.locator('#pause-exit').click();
  await page.locator('#pause-exit').click();
  await expect(page.locator('#start-overlay')).toBeVisible();
  await expect(page.locator('#map')).not.toHaveClass(/regional/);
  expect((await fillOf(page, 'GRL')).opacity).not.toBe(out.opacity);
});

test('the plain map does not show Antarctica (it would fill the bottom edge)', async ({ page }) => {
  await openGame(page);
  expect((await fillOf(page, 'ATA')).display).toBe('none');
  expect((await fillOf(page, 'GRL')).display).not.toBe('none');
});
