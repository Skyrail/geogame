// Replaces Antarctica's outline in data/countries.json with the one the satellite picture shows. Natural Earth's polygon is the
// continent, but the picture also has the big ice shelves (Ross, Ronne–Filchner, Amery …), up to 15° beyond it, which stayed bright when
// the terrain background dimmed the rest of the land. Antarctica is scenery (not a country), so only the look changes.
//
// The picture's southern strip (south of 60°S) is thresholded for snow and ice, joined with Natural Earth's polygon, closed, filled solid,
// outlined and thinned. Run it after tools/build-map.mjs (which rewrites the data file with Natural Earth's Antarctica again):
//   node tools/build-ice.mjs [--debug overlay.png]
// Needs the Blue Marble tiles in tools/source/bmng/august/ (see tools/build-terrain.mjs).
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { decodeMap, encodeMap } from '../js/map/data.js';
import { dilate, close, fillHoles, traceLoops, simplifyRing, simplifyOpen, coastPath } from './ice.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data/countries.json');
const TILE = (c) => join(ROOT, `tools/source/bmng/august/world.topo.bathy.200408.3x21600x21600.${c}2.jpg`); // the southern tiles: 0°…90°S
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const debug = arg('debug', null);

const TOP_LAT = 60;                  // the strip runs from 60°S to the pole
const PX = 0.0333333;                // degrees a pixel (3 pixels per 0.1°)
const SRC = 21600, SCALE = 8;        // the tiles are 21 600 px for 90°: shrunk 8× to 2 700, so a pixel is 1/30°
const TILE_PX = SRC / SCALE;
const w = 4 * TILE_PX, h = Math.round((90 - TOP_LAT) / 90 * TILE_PX);
const BRIGHT = 135;                  // snow and ice: all three channels above this (lower than white, to take the grey-blue shelf edges and sea ice)
const GROW = 5;                      // pixels (0.17°): outward, so the fringe of the shelf edge isn't left bright
const CLOSE = 8;                     // pixels: joins the speckle of dark rock and sea ice into one shape
const TOLERANCE = 0.04;              // degrees: how far the thinned outline may stray

// The strip of picture, in colour
const parts = [];
for (const [i, c] of ['A', 'B', 'C', 'D'].entries()) {
  const row0 = Math.round((TOP_LAT / 90) * SRC);
  const buf = await sharp(TILE(c), { limitInputPixels: false }).extract({ left: 0, top: row0, width: SRC, height: SRC - row0 }).resize(TILE_PX, h).raw().toBuffer();
  parts.push({ input: buf, raw: { width: TILE_PX, height: h, channels: 3 }, left: i * TILE_PX, top: 0 });
}
const { data: strip, info } = await sharp({ create: { width: w, height: h, channels: 3, background: '#000' } }).composite(parts).removeAlpha().raw().toBuffer({ resolveWithObject: true });
if (info.channels !== 3 || strip.length !== w * h * 3) throw new Error(`the strip should be ${w}×${h} with 3 channels, got ${info.width}×${info.height} with ${info.channels}`);

// Snow and ice …
const snow = new Uint8Array(w * h);
for (let i = 0; i < w * h; i++) snow[i] = strip[i * 3] > BRIGHT && strip[i * 3 + 1] > BRIGHT && strip[i * 3 + 2] > BRIGHT ? 1 : 0;
// … joined with Natural Earth's own polygon (rock and all), drawn as an SVG over the same grid
const { countries, territories } = decodeMap(JSON.parse(readFileSync(DATA, 'utf8')));
const ata = territories.find((t) => t.id === 'ATA');
if (!ata) throw new Error('no ATA in the data: run tools/build-map.mjs first');
const d = ata.polygons.map((poly) => poly.map((r) => `M${r.map(([lo, la]) => `${lo} ${-la}`).join('L')}Z`).join('')).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="-180 ${TOP_LAT} 360 ${90 - TOP_LAT}"><rect x="-180" y="${TOP_LAT}" width="360" height="30" fill="#000"/><path d="${d}" fill="#fff" fill-rule="evenodd"/></svg>`;
const ne = await sharp(Buffer.from(svg), { density: 72 }).greyscale().raw().toBuffer();
const union = { data: new Uint8Array(w * h), w, h };
for (let i = 0; i < w * h; i++) union.data[i] = snow[i] || ne[i] > 128 ? 1 : 0;

// Closed, filled solid (the top row is open sea), then outlined
const solid = dilate(fillHoles(close(union, CLOSE)), GROW); // grown a little (as far as the picture's bright fringe reaches beyond the threshold)
const lonOf = (x) => -180 + x * (360 / w), latOf = (y) => -TOP_LAT - y * ((90 - TOP_LAT) / h);
const round = (n) => Number(n.toFixed(3));
// The loop that runs from the western edge to the eastern one (the whole continent, with its shelves) is stored as its coast alone,
// west to east, closed by repeating its first point (the data's rings are closed): js/map/seam.js sees that its ends are a world apart,
// and closes it along the pole (down each edge of the world in small steps) when it is cut. Every other loop is an ordinary ring.
let polar = 0;
const toLonLat = (r) => r.map(([x, y]) => [round(lonOf(x)), round(latOf(y))]);
const rings = traceLoops(solid).map((loop) => {
  const coast = coastPath(loop, w, h);
  if (!coast) return toLonLat(simplifyRing(loop, TOLERANCE / PX));
  polar++;
  const path = toLonLat(simplifyOpen(coast, TOLERANCE / PX));
  return [...path, path[0]];
}).filter((r) => r.length >= 4);
if (polar !== 1) throw new Error(`expected one outline round the pole, found ${polar}`);
const points = rings.reduce((n, r) => n + r.length, 0);

// One polygon whose rings are all the outlines (outer and holes alike): drawn with the even-odd rule, as every polygon is.
const before = ata.polygons.reduce((n, p) => n + p.reduce((k, r) => k + r.length, 0), 0);
ata.polygons = [rings];
writeFileSync(DATA, JSON.stringify(encodeMap({ version: 1, source: JSON.parse(readFileSync(DATA, 'utf8')).source, countries, territories })));
console.log(`Antarctica: ${rings.length} outlines, ${points} points (Natural Earth's polygon had ${before}); data ${(statSync(DATA).size / 1024).toFixed(0)} KB`);

if (debug) { // the picture's strip with the new outline in red, for a look
  const dpath = rings.map((r) => `M${r.map(([lo, la]) => `${(lo + 180) / (360 / w)} ${(-la - TOP_LAT) / ((90 - TOP_LAT) / h)}`).join('L')}Z`).join('');
  const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><path d="${dpath}" fill="none" stroke="#f00" stroke-width="2"/></svg>`);
  const ow = 2700, oh = Math.round((h * ow) / w);
  const base = await sharp(strip, { raw: { width: w, height: h, channels: 3 } }).resize(ow, oh).png().toBuffer();
  const lines = await sharp(overlay, { density: 72 }).resize(ow, oh, { fit: 'fill' }).png().toBuffer();
  await sharp(base).composite([{ input: lines }]).toFile(debug);
  // a close-up at full resolution (lon 90…150, lat 62…76°S) with the outlines in red and the snow pixels as they were thresholded
  const cx0 = Math.round((90 + 180) / (360 / w)), cx1 = Math.round((150 + 180) / (360 / w)), cy0 = Math.round((62 - TOP_LAT) / ((90 - TOP_LAT) / h)), cy1 = Math.round((76 - TOP_LAT) / ((90 - TOP_LAT) / h));
  const cw = cx1 - cx0, ch = cy1 - cy0;
  const crop = await sharp(strip, { raw: { width: w, height: h, channels: 3 } }).extract({ left: cx0, top: cy0, width: cw, height: ch }).png().toBuffer();
  const cpath = rings.map((r) => `M${r.map(([lo, la]) => `${(lo + 180) / (360 / w) - cx0} ${(-la - TOP_LAT) / ((90 - TOP_LAT) / h) - cy0}`).join('L')}Z`).join('');
  const clines = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}"><path d="${cpath}" fill="none" stroke="#f00" stroke-width="1.5"/></svg>`), { density: 72 }).resize(cw, ch, { fit: 'fill' }).png().toBuffer();
  await sharp(crop).composite([{ input: clines }]).toFile(debug.replace(/\.png$/, '-crop.png'));
  console.log('overlay:', debug);
}
