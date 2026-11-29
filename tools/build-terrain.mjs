// Builds the terrain background images: Natural Earth I with Shaded Relief and Water (public domain) reprojected into each map
// projection and centre the game offers, one webp per combination in terrain/ (the game loads just the one in use), at two quality
// levels: standard (10 800 px wide: the source's own resolution) in terrain/, and light (5 400 px, a quarter of the pixels, for phones and
// low-powered devices) in terrain/light/.
//
// Source: https://naciscdn.org/naturalearth/50m/raster/NE1_50M_SR_W.zip → unzip into tools/source/ne1/ (git-ignored, 88 MB).
// Usage: node tools/build-terrain.mjs [--only equal-earth] [--set standard|light]
// No new dependencies: the reprojection runs in the Chromium that Playwright already installs, with the game's own projection code.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { PROJECTIONS, CENTRE_IDS } from '../js/map/projections/index.js';
import { terrainName } from '../js/map/terrain.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TIF = join(ROOT, 'tools/source/ne1/NE1_50M_SR_W/NE1_50M_SR_W.tif');
const JPG = join(ROOT, 'tools/source/ne1/NE1_50M_SR_W.jpg');
const OUT = join(ROOT, 'terrain');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const only = arg('only', null), onlySet = arg('set', null);
const SETS = [{ id: 'standard', width: 10800, quality: 0.8 }, { id: 'light', width: 5400, quality: 0.75 }];

if (!existsSync(TIF)) { console.error(`Missing ${TIF}: see the comment at the top of this file.`); process.exit(1); }
if (!existsSync(JPG)) { // Chromium can't read a TIFF: make a JPEG once (macOS sips)
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '95', TIF, '--out', JPG], { stdio: 'ignore' });
}
mkdirSync(join(OUT, 'light'), { recursive: true });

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
  for (const set of SETS) {
    if (onlySet && set.id !== onlySet) continue;
    for (const id of Object.keys(PROJECTIONS)) {
      if (only && id !== only) continue;
      for (const centre of centres) {
        const { w, h, url } = await page.evaluate(([p, c, wd, q]) => window.renderTerrain(p, c, wd, q), [id, centre, set.width, set.quality]);
        const name = terrainName(id, centre, set.id);
        const file = join(OUT, name);
        writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
        console.log(`${name}: ${w}×${h}, ${(statSync(file).size / 1048576).toFixed(2)} MB`);
      }
    }
  }
} finally {
  await browser.close();
  server.kill();
}
