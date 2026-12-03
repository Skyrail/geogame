// One-off: Natural Earth 1:10m admin-0 GeoJSON → data/countries.json (version 2, compact: see js/map/data.js)
// Usage: node tools/build-map.mjs tools/source/ne_10m_admin_0_countries.geojson [--tolerance 0.008] [--out data/countries.json] [--topology]
// --topology thins every border once, so neighbouring countries keep meeting (tools/topo-simplify.mjs); the lite file is made with it.
// A second, lighter file for phones is made the same way with a larger tolerance (see LITE in package.json's `build:map`).
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALLOWLIST, MERGES, NAME_OVERRIDES, SCENERY, DETACH } from './country-list.mjs';
import { stitchPolygons } from './stitch.mjs';
import { dp, simplifyShared } from './topo-simplify.mjs';
import { dissolvePolygons } from './dissolve.mjs';
import { encodeMap } from '../js/map/data.js';

const SOURCE_LABEL =
  'Natural Earth 1:10m admin-0 countries, natural-earth-vector (public domain)';
const argv = process.argv.slice(2);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : fallback; };
const TOPOLOGY = argv.includes('--topology');
const TOLERANCE = Number(opt('tolerance', 0.008)); // Douglas–Peucker tolerance, degrees
const MIN_HOLE_AREA = 0.0005; // holes under this (deg²) are dropped; no island ring is ever dropped (M19)
const MAX_BYTES = 2.5 * 1024 * 1024; // the size budget: the build fails above it
const DECIMALS = 3;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', opt('out', 'data/countries.json'));

const fail = (msg) => {
  console.error(`ERROR: ${msg}`);
  process.exit(1);
};

const inPath = argv[0];
if (!inPath) fail('usage: node tools/build-map.mjs <path to ne_50m_admin_0_countries.geojson>');

const geo = JSON.parse(readFileSync(inPath, 'utf8'));

// Polygon → MultiPolygon coordinates
const toMulti = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);

// Simplify a closed ring (first point == last); never fewer than 4 points.
function simplifyRing(ring, tol) {
  const open = ring.slice(0, -1);
  // split at the farthest point from the start so closed rings simplify sensibly
  let far = 0, fd = -1;
  for (let i = 1; i < open.length; i++) {
    const d = Math.hypot(open[i][0] - open[0][0], open[i][1] - open[0][1]);
    if (d > fd) { fd = d; far = i; }
  }
  const a = dp(open.slice(0, far + 1), tol);
  const b = dp([...open.slice(far), open[0]], tol);
  const out = [...a, ...b.slice(1, -1)];
  if (out.length < 3) return ring; // would collapse; keep original
  out.push(out[0]);
  return out;
}

const ringArea = (r) => {
  let s = 0;
  for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1];
  return Math.abs(s) / 2;
};

const round = (n) => Number(n.toFixed(DECIMALS));

// Natural Earth's shapes are cut at ±180°: sew the pieces back together first (longitudes may then run past ±180°).
// prepare: stitch, and drop tiny holes. finish: thin each ring on its own, round. (With --topology the thinning is done across all
// countries at once instead: see simplifyShared.)
function prepare(rawPolys) {
  return stitchPolygons(rawPolys).map((poly) => poly.filter((ring, ri) => ri === 0 || ringArea(ring) >= MIN_HOLE_AREA));
}
const roundRing = (ring) => ring.map(([x, y]) => [round(x), round(y)]);
function finish(polys) {
  return polys.map((poly) => poly
    .map((ring, ri) => {
      const simple = roundRing(simplifyRing(ring, TOLERANCE));
      if (simple.length >= 4) return simple;
      return ri === 0 ? roundRing(ring) : null; // outer ring is never dropped
    })
    .filter(Boolean));
}
const processPolygons = (rawPolys) => finish(prepare(rawPolys));

// 1-2. Filter, merge, validate
const allow = new Set(ALLOWLIST);
const byId = new Map();
const dropped = [];
const territoryFeatures = []; // dropped features kept as non-interactive scenery
const SKIP_TERRITORIES = new Set(); // (none: Antarctica is kept as scenery too, but hidden in the plain map: css/main.css. The terrain picture's snow needs dimming like any other land that isn't in play)
const merged = [];

for (const f of geo.features) {
  const p = f.properties;
  const id = p.ADM0_A3;
  if (id in MERGES) {
    merged.push(`${id} (${p.NAME}) → ${MERGES[id]}`);
    f.__mergeInto = MERGES[id];
  } else if (!allow.has(id)) {
    if (!SCENERY.includes(id)) fail(`unknown source feature ${id} (${p.NAME}) [${p.TYPE}]: add it to MERGES or SCENERY in tools/country-list.mjs`);
    dropped.push(`${id} ${p.NAME} [${p.TYPE}]`);
    if (!SKIP_TERRITORIES.has(id)) territoryFeatures.push(f);
    continue;
  }
  const target = f.__mergeInto ?? id;
  let c = byId.get(target);
  if (!c) {
    c = { id: target, iso2: null, name: null, subregion: null, altNames: [], polygons: [] };
    byId.set(target, c);
  }
  c.polygons.push(...toMulti(f.geometry));
  if (!f.__mergeInto) {
    c.iso2 = p.ISO_A2_EH;
    c.name = NAME_OVERRIDES[id] ?? p.NAME;
    c.subregion = p.SUBREGION; // merged features keep the target's value
  }
}

// Merged features (Somaliland into Somalia, the bases into Cyprus, Baikonur into Kazakhstan, …) share borders with the country they were
// folded into: dissolve those, so no line is drawn between the pieces and a filled hole leaves no ring.
for (const target of new Set(Object.values(MERGES))) {
  const c = byId.get(target);
  const { polygons, joined } = dissolvePolygons(c.polygons);
  c.polygons = polygons;
  console.log(`dissolved: ${target}: ${joined} group(s) of pieces joined`);
}

// Detached parts (see DETACH): split off before simplifying, and drawn as scenery.
const detached = [];
for (const [id, { keep: [w, s, e, n], id: sceneryId, name }] of Object.entries(DETACH)) {
  const c = byId.get(id);
  if (!c) fail(`DETACH names ${id}, which is not a country`);
  const centre = (poly) => { const r = poly[0]; return [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length]; };
  const inside = (poly) => { const [x, y] = centre(poly); return x >= w && x <= e && y >= s && y <= n; };
  const away = c.polygons.filter((poly) => !inside(poly));
  c.polygons = c.polygons.filter(inside);
  if (!c.polygons.length || !away.length) fail(`DETACH ${id}: kept ${c.polygons.length}, split off ${away.length}`);
  detached.push({ id: sceneryId, name, polygons: away });
  console.log(`detached: ${away.length} polygons of ${id} → scenery ${sceneryId}`);
}

const missing = ALLOWLIST.filter((id) => !byId.has(id));
if (missing.length) fail(`missing from source: ${missing.join(', ')}`);
if (byId.size !== 198) fail(`expected 198 countries, got ${byId.size}`);

let countriesDone = false;
const topologyGroups = []; // [{ item, polys }] for countries and territories, when thinning across all of them
if (!TOPOLOGY) { for (const c of byId.values()) c.polygons = processPolygons(c.polygons); countriesDone = true; }
else for (const c of byId.values()) topologyGroups.push({ item: c, polys: prepare(c.polygons) });

const countries = ALLOWLIST.map((id) => byId.get(id)).sort((a, b) => a.name.localeCompare(b.name));

for (const d of dropped) console.log(`dropped: ${d}`);
for (const m of merged) console.log(`merged: ${m}`);

// 5. Write
const territoryItems = territoryFeatures
  .map((f) => ({ id: f.properties.ADM0_A3, name: f.properties.NAME, polygons: toMulti(f.geometry) }))
  .concat(detached.map((d) => ({ id: d.id, name: d.name, polygons: d.polygons })));
if (TOPOLOGY) {
  for (const t of territoryItems) topologyGroups.push({ item: t, polys: prepare(t.polygons) });
  const thinned = simplifyShared(topologyGroups.map((g) => g.polys), TOLERANCE);
  topologyGroups.forEach((g, i) => { g.item.polygons = thinned[i].map((poly) => poly.map(roundRing)); });
} else {
  for (const t of territoryItems) t.polygons = processPolygons(t.polygons);
}
const territories = territoryItems.sort((a, b) => a.name.localeCompare(b.name));

const out = { version: 1, source: SOURCE_LABEL, countries, territories };
const text = JSON.stringify(encodeMap(out)); // version 2: compact delta-encoded rings (js/map/data.js)
if (Buffer.byteLength(text) > MAX_BYTES) fail(`data is ${(Buffer.byteLength(text) / 1048576).toFixed(2)} MB, over the ${(MAX_BYTES / 1048576).toFixed(1)} MB budget: raise TOLERANCE`);
writeFileSync(OUT, text);

const points = countries.reduce(
  (n, c) => n + c.polygons.reduce((m, poly) => m + poly.reduce((k, r) => k + r.length, 0), 0), 0);
console.log(`countries: ${countries.length}, territories: ${territories.length}, dropped: ${dropped.length}, merged: ${merged.length}`);
console.log(`points: ${points}, size: ${(statSync(OUT).size / 1024).toFixed(0)} KB`);
