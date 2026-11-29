// Builds the terrain background: Natural Earth I with Shaded Relief and Water (public domain) reprojected into each map projection and
// centre the game offers, cut into a tile pyramid (js/map/tiles.js): terrain/<projection>[-<centre>]/<z>/<x>/<y>.webp, 512 px tiles,
// levels 0..TERRAIN_MAX_ZOOM (js/map/terrain.js). The game loads just the tiles on screen, so any resolution costs the same to draw; the
// two quality levels ('standard', 'light') are caps on the same tiles.
//
// Source (git-ignored, in tools/source/ne1/; the highest resolution found is used):
//   1:10m, 21 600 × 10 800: https://naciscdn.org/naturalearth/10m/raster/NE1_HR_LC_SR_W.zip (323 MB)
//   1:50m, 10 800 ×  5 400: https://naciscdn.org/naturalearth/50m/raster/NE1_50M_SR_W.zip (88 MB)
// Usage: node tools/build-terrain.mjs [--only equal-earth] [--maxzoom 4] [--quality 0.8]
// No new dependencies: the reprojection runs in the Chromium that Playwright already installs, with the game's own projection code.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { PROJECTIONS, CENTRE_IDS } from '../js/map/projections/index.js';
import { terrainName, tilePath, TERRAIN_MAX_ZOOM } from '../js/map/terrain.js';
import { gridSize, TILE_PX } from '../js/map/tiles.js';
import { worldSize } from '../js/map/viewport.js';
import { buildProjection } from '../js/map/projections/index.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'tools/source/ne1');
const SOURCES = [['NE1_HR_LC_SR_W.tif', 'NE1_HR_LC_SR_W.jpg'], ['NE1_50M_SR_W/NE1_50M_SR_W.tif', 'NE1_50M_SR_W.jpg']];
const found = SOURCES.find(([tif]) => existsSync(join(SRC, tif)));
const TIF = found ? join(SRC, found[0]) : null, JPG = found ? join(SRC, found[1]) : null;
const OUT = join(ROOT, 'terrain');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const only = arg('only', null), maxZoom = Number(arg('maxzoom', TERRAIN_MAX_ZOOM)), quality = Number(arg('quality', 0.8));

if (!TIF) { console.error('No source picture in tools/source/ne1/: see the comment at the top of this file.'); process.exit(1); }
console.log('source:', TIF);
if (!existsSync(JPG)) { // Chromium can't read a TIFF: make a JPEG once (macOS sips)
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '95', TIF, '--out', JPG], { stdio: 'ignore' });
}
mkdirSync(OUT, { recursive: true });

const PORT = 8123;
const server = spawn('node', [join(ROOT, 'tools/serve.mjs'), String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route('**/__source.jpg', (route) => route.fulfill({ body: readFileSync(JPG), contentType: 'image/jpeg' }));
  await page.goto(`http://localhost:${PORT}/tools/terrain-page.html`);
  await page.waitForFunction(() => window.ready);
  console.log('source', await page.evaluate(() => window.loadSource('/__source.jpg')));
  const centres = [null, ...CENTRE_IDS];
  for (const id of Object.keys(PROJECTIONS)) {
    if (only && id !== only) continue;
    for (const centre of centres) {
      const name = terrainName(id, centre);
      const [W, H] = worldSize(buildProjection(id, centre));
      let count = 0, bytes = 0;
      for (let z = 0; z <= maxZoom; z++) {
        const { cols, rows } = gridSize(W, H, z);
        for (let x = 0; x < cols; x++) {
          mkdirSync(join(OUT, name, String(z), String(x)), { recursive: true });
          for (let y = 0; y < rows; y++) {
            const url = await page.evaluate(([p, c, zz, xx, yy, size, q]) => window.renderTile(p, c, zz, xx, yy, size, q), [id, centre, z, x, y, TILE_PX, quality]);
            const buf = Buffer.from(url.split(',')[1], 'base64');
            writeFileSync(join(OUT, name, tilePath(z, x, y)), buf);
            count++; bytes += buf.length;
          }
        }
      }
      console.log(`${name}: ${count} tiles, ${(bytes / 1048576).toFixed(2)} MB`);
    }
  }
} finally {
  await browser.close();
  server.kill();
}
