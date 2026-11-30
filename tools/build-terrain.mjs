// Builds the terrain background: a world picture reprojected into each map projection and centre the game offers, cut into a tile pyramid
// (js/map/tiles.js): terrain/<projection>[-<centre>]/<z>/<x>/<y>.webp, 512 px tiles. Levels up to TERRAIN_DENSE_ZOOM are built everywhere;
// finer ones (see TERRAIN_MAX_ZOOM in js/map/terrain.js) only over countries, with a terrain/<set>/meta.json listing which tiles exist.
// The game loads just the tiles on screen, so any resolution costs the same to draw; the two quality levels are caps on the same tiles.
//
// How: the source picture is decoded once (sharp) into shared memory, with a chain of half-size copies (mips) so coarse tiles are
// averaged; a pool of worker threads, one per core, renders tiles (terrain-tile.mjs: the game's own projection code run backwards,
// then a bilinear lookup) and encodes them as webp (sharp). No browser, no Python.
//
// Sources (git-ignored, in tools/source/; the first found is used). Both are equirectangular (x is longitude, y latitude):
//   NASA Blue Marble Next Generation, August, topography and bathymetry, 86 400 × 43 200 as eight 21 600 px tiles (401 MB of JPEGs):
//     https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/ → tools/source/bmng/august/
//     (world.topo.bathy.200408.3x21600x21600.A1.jpg … D2.jpg; A–D run west to east, 1 is north of the equator, 2 south)
//   Natural Earth I with Shaded Relief and Water, 21 600 × 10 800 (323 MB): https://naciscdn.org/naturalearth/10m/raster/NE1_HR_LC_SR_W.zip
//     → tools/source/ne1/ (or its 1:50m sibling, 10 800 × 5 400)
// Usage: node tools/build-terrain.mjs [--only winkel-tripel] [--maxzoom 6] [--quality 80] [--workers 17] [--block 8] [--source bmng|ne]
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import sharp from 'sharp';
import { PROJECTIONS, CENTRE_IDS, buildProjection } from '../js/map/projections/index.js';
import { terrainName, tilePath, terrainMaxZoom, TERRAIN_DENSE_ZOOM } from '../js/map/terrain.js';
import { gridSize, sparseColumns } from '../js/map/tiles.js';
import { worldSize } from '../js/map/viewport.js';
import { decodeMap } from '../js/map/data.js';
import { readFileSync } from 'node:fs';
import { BLOCK } from './terrain-tile.mjs';
import { countryMask, landTiles } from './terrain-mask.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'tools/source');
const OUT = join(ROOT, 'terrain');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const only = arg('only', null), cap = Number(arg('maxzoom', 99)), quality = Number(arg('quality', 80));
const workers = Number(arg('workers', Math.max(1, availableParallelism() - 1))), block = Number(arg('block', BLOCK));
const MIN_MIP_WIDTH = 1000;

// --- find the source ---
const BM_DIR = join(SRC, 'bmng/august'), BM_TILE = (c, r) => join(BM_DIR, `world.topo.bathy.200408.3x21600x21600.${c}${r}.jpg`);
const bmngFound = ['A', 'B', 'C', 'D'].every((c) => [1, 2].every((r) => existsSync(BM_TILE(c, r))));
const NE = ['ne1/NE1_HR_LC_SR_W.tif', 'ne1/NE1_50M_SR_W/NE1_50M_SR_W.tif'].find((s) => existsSync(join(SRC, s)));
const which = arg('source', bmngFound ? 'bmng' : 'ne');
if ((which === 'bmng' && !bmngFound) || (which === 'ne' && !NE)) { console.error(`No ${which} source picture in tools/source/: see the comment at the top of this file.`); process.exit(1); }
console.log('source:', which === 'bmng' ? BM_DIR : join(SRC, NE));

// --- the source and its mips, in shared memory ---
const t0 = Date.now();
const share = (buf) => { const sab = new SharedArrayBuffer(buf.length); new Uint8Array(sab).set(buf); return sab; };
const mips = [];
if (which === 'bmng') {
  // 86 400 × 43 200 would be 11 GB of pixels, and no level up to 6 needs more than half of that: the first mip (43 200 × 21 600, 2.8 GB)
  // is made tile by tile from the eight JPEGs (decoded at half size) and the finer one never exists.
  const w = 43200, h = 21600, half = 10800;
  const sab = new SharedArrayBuffer(w * h * 3), mosaic = new Uint8Array(sab);
  for (const [ci, c] of ['A', 'B', 'C', 'D'].entries()) {
    for (const r of [1, 2]) {
      const raw = await sharp(BM_TILE(c, r), { limitInputPixels: false }).resize(half, half, { kernel: 'lanczos3' }).removeAlpha().toColourspace('srgb').raw().toBuffer();
      for (let row = 0; row < half; row++) mosaic.set(raw.subarray(row * half * 3, (row + 1) * half * 3), (((r - 1) * half + row) * w + ci * half) * 3);
    }
  }
  mips.push({ buffer: sab, w, h });
} else {
  const raw = await sharp(join(SRC, NE), { limitInputPixels: false }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  mips.push({ buffer: share(raw.data), w: raw.info.width, h: raw.info.height });
}
while (mips[mips.length - 1].w > MIN_MIP_WIDTH) { // halve until the coarsest mip is about as wide as a few tiles, so even level 0 samples an averaged copy
  const prev = mips[mips.length - 1];
  const w = Math.round(prev.w / 2), h = Math.round(prev.h / 2);
  const half = await sharp(new Uint8Array(prev.buffer), { raw: { width: prev.w, height: prev.h, channels: 3 }, limitInputPixels: false }).resize(w, h, { kernel: 'lanczos3' }).raw().toBuffer();
  mips.push({ buffer: share(half), w, h });
}
console.log(`mips: ${mips.map((m) => m.w).join(', ')} wide, ready in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// --- the jobs: every tile of every set, coarse levels first; beyond the complete levels only the tiles over countries ---
const sets = [];
for (const id of Object.keys(PROJECTIONS)) {
  if (only && id !== only) continue;
  for (const centre of [null, ...CENTRE_IDS]) sets.push({ id, centre, name: terrainName(id, centre), maxZoom: Math.min(cap, terrainMaxZoom(id)) });
}
let mask = null;
if (sets.some((s) => s.maxZoom > TERRAIN_DENSE_ZOOM)) {
  const { countries } = decodeMap(JSON.parse(readFileSync(join(ROOT, 'data/countries.json'), 'utf8')));
  mask = await countryMask(countries);
  console.log(`country mask ${mask.w}×${mask.h}`);
}
const jobs = [];
for (const set of sets) {
  rmSync(join(OUT, set.name), { recursive: true, force: true }); // never mix tiles from two builds
  const projection = buildProjection(set.id, set.centre);
  const [W, H] = worldSize(projection);
  set.count = 0; set.bytes = 0; set.sparse = {};
  for (let z = 0; z <= set.maxZoom; z++) {
    const { cols, rows } = gridSize(W, H, z);
    const wanted = z > TERRAIN_DENSE_ZOOM ? landTiles({ projection, W, H, z, mask }) : null;
    const kept = [];
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        if (wanted && !wanted.has(`${x},${y}`)) continue;
        mkdirSync(join(OUT, set.name, String(z), String(x)), { recursive: true });
        jobs.push({ set, projectionId: set.id, centre: set.centre, z, x, y, file: join(OUT, set.name, tilePath(z, x, y)) });
        kept.push({ x, y });
      }
    }
    if (wanted) { set.sparse[z] = sparseColumns(kept); console.log(`${set.name} level ${z}: ${kept.length} of ${cols * rows} tiles`); }
  }
  if (set.maxZoom > TERRAIN_DENSE_ZOOM) { mkdirSync(join(OUT, set.name), { recursive: true }); writeFileSync(join(OUT, set.name, 'meta.json'), JSON.stringify({ dense: TERRAIN_DENSE_ZOOM, sparse: set.sparse })); }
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
