// Builds the terrain background: Natural Earth I with Shaded Relief and Water (public domain) reprojected into each map projection and
// centre the game offers, cut into a tile pyramid (js/map/tiles.js): terrain/<projection>[-<centre>]/<z>/<x>/<y>.webp, 512 px tiles,
// levels 0..TERRAIN_MAX_ZOOM (js/map/terrain.js). The game loads just the tiles on screen, so any resolution costs the same to draw; the
// two quality levels ('standard', 'light') are caps on the same tiles.
//
// How: the source picture is decoded once (sharp) into shared memory, with a chain of half-size copies (mips) so coarse tiles are
// averaged; a pool of worker threads, one per core, renders tiles (terrain-tile.mjs: the game's own projection code run backwards,
// then a bilinear lookup) and encodes them as webp (sharp). Nothing else is needed: no browser, no Python.
//
// Source (git-ignored, in tools/source/ne1/; the highest resolution found is used):
//   1:10m, 21 600 × 10 800: https://naciscdn.org/naturalearth/10m/raster/NE1_HR_LC_SR_W.zip (323 MB)
//   1:50m, 10 800 ×  5 400: https://naciscdn.org/naturalearth/50m/raster/NE1_50M_SR_W.zip (88 MB)
// Usage: node tools/build-terrain.mjs [--only winkel-tripel] [--maxzoom 5] [--quality 80] [--workers 17] [--block 8]
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import sharp from 'sharp';
import { PROJECTIONS, CENTRE_IDS, buildProjection } from '../js/map/projections/index.js';
import { terrainName, tilePath, TERRAIN_MAX_ZOOM } from '../js/map/terrain.js';
import { gridSize } from '../js/map/tiles.js';
import { worldSize } from '../js/map/viewport.js';
import { BLOCK } from './terrain-tile.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'tools/source/ne1');
const OUT = join(ROOT, 'terrain');
const SOURCES = ['NE1_HR_LC_SR_W.tif', 'NE1_50M_SR_W/NE1_50M_SR_W.tif'];
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const only = arg('only', null), maxZoom = Number(arg('maxzoom', TERRAIN_MAX_ZOOM)), quality = Number(arg('quality', 80));
const workers = Number(arg('workers', Math.max(1, availableParallelism() - 1))), block = Number(arg('block', BLOCK));
const MIN_MIP_WIDTH = 1000;

const found = SOURCES.find((s) => existsSync(join(SRC, s)));
if (!found) { console.error('No source picture in tools/source/ne1/: see the comment at the top of this file.'); process.exit(1); }
console.log('source:', join(SRC, found));

// --- the source and its mips, in shared memory ---
const t0 = Date.now();
const share = (buf) => { const sab = new SharedArrayBuffer(buf.length); new Uint8Array(sab).set(buf); return sab; };
const raw = await sharp(join(SRC, found), { limitInputPixels: false }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
let level = { buffer: share(raw.data), w: raw.info.width, h: raw.info.height };
const mips = [level];
while (level.w > MIN_MIP_WIDTH) { // halve until the coarsest mip is about as wide as a few tiles, so even level 0 samples an averaged copy
  const w = Math.round(level.w / 2), h = Math.round(level.h / 2);
  const half = await sharp(new Uint8Array(level.buffer), { raw: { width: level.w, height: level.h, channels: 3 } }).resize(w, h, { kernel: 'lanczos3' }).raw().toBuffer();
  level = { buffer: share(half), w, h };
  mips.push(level);
}
console.log(`decoded ${mips[0].w}×${mips[0].h} and ${mips.length - 1} mips in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// --- the jobs: every tile of every set, coarse levels first ---
const sets = [];
for (const id of Object.keys(PROJECTIONS)) {
  if (only && id !== only) continue;
  for (const centre of [null, ...CENTRE_IDS]) sets.push({ id, centre, name: terrainName(id, centre) });
}
const jobs = [];
for (const set of sets) {
  rmSync(join(OUT, set.name), { recursive: true, force: true }); // never mix tiles from two builds
  const [W, H] = worldSize(buildProjection(set.id, set.centre));
  set.count = 0; set.bytes = 0;
  for (let z = 0; z <= maxZoom; z++) {
    const { cols, rows } = gridSize(W, H, z);
    for (let x = 0; x < cols; x++) {
      mkdirSync(join(OUT, set.name, String(z), String(x)), { recursive: true });
      for (let y = 0; y < rows; y++) jobs.push({ set, projectionId: set.id, centre: set.centre, z, x, y, file: join(OUT, set.name, tilePath(z, x, y)) });
    }
  }
}
console.log(`${jobs.length} tiles in ${sets.length} sets, ${workers} workers`);

// --- the pool ---
let next = 0, done = 0;
const started = Date.now();
await new Promise((resolve, reject) => {
  const pool = [];
  const feed = (w) => {
    if (next >= jobs.length) { if (done >= jobs.length) { pool.forEach((p) => p.terminate()); resolve(); } return; }
    const j = jobs[next];
    w.postMessage({ id: next++, projectionId: j.projectionId, centre: j.centre, z: j.z, x: j.x, y: j.y, file: j.file });
  };
  for (let n = 0; n < workers; n++) {
    const w = new Worker(new URL('./terrain-worker.mjs', import.meta.url), { workerData: { mips, quality, block } });
    w.on('message', (m) => {
      if (m.ready) return feed(w);
      const job = jobs[m.id];
      job.set.count++; job.set.bytes += m.bytes;
      done++;
      if (done % 200 === 0 || done === jobs.length) {
        const rate = done / ((Date.now() - started) / 1000);
        process.stdout.write(`\r${done}/${jobs.length} tiles, ${rate.toFixed(1)}/s, about ${Math.ceil((jobs.length - done) / rate / 60)} min left   `);
      }
      feed(w);
    });
    w.on('error', reject);
    pool.push(w);
  }
});
console.log('');
for (const set of sets) console.log(`${set.name}: ${set.count} tiles, ${(set.bytes / 1048576).toFixed(2)} MB`);
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
