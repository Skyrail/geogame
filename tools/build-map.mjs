// One-off: Natural Earth admin-0 GeoJSON → data/countries.json
// Usage: node tools/build-map.mjs tools/source/ne_50m_admin_0_countries.geojson
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALLOWLIST, MERGES, NAME_OVERRIDES } from './country-list.mjs';

const SOURCE_LABEL = 'Natural Earth 1:50m admin-0 countries (public domain)';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'countries.json');

const fail = (msg) => {
  console.error(`ERROR: ${msg}`);
  process.exit(1);
};

const inPath = process.argv[2];
if (!inPath) fail('usage: node tools/build-map.mjs <path to ne_50m_admin_0_countries.geojson>');

const geo = JSON.parse(readFileSync(inPath, 'utf8'));

// Polygon → MultiPolygon coordinates
const toMulti = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);

// 1-2. Filter, merge, validate
const allow = new Set(ALLOWLIST);
const byId = new Map();
const dropped = [];
const merged = [];

for (const f of geo.features) {
  const p = f.properties;
  const id = p.ADM0_A3;
  if (id in MERGES) {
    merged.push(`${id} (${p.NAME}) → ${MERGES[id]}`);
    f.__mergeInto = MERGES[id];
  } else if (!allow.has(id)) {
    dropped.push(`${id} ${p.NAME} [${p.TYPE}]`);
    continue;
  }
  const target = f.__mergeInto ?? id;
  let c = byId.get(target);
  if (!c) {
    c = { id: target, iso2: null, name: null, altNames: [], polygons: [] };
    byId.set(target, c);
  }
  c.polygons.push(...toMulti(f.geometry));
  if (!f.__mergeInto) {
    c.iso2 = p.ISO_A2_EH;
    c.name = NAME_OVERRIDES[id] ?? p.NAME;
  }
}

const missing = ALLOWLIST.filter((id) => !byId.has(id));
if (missing.length) fail(`missing from source: ${missing.join(', ')}`);
if (byId.size !== 198) fail(`expected 198 countries, got ${byId.size}`);

const countries = ALLOWLIST.map((id) => byId.get(id)).sort((a, b) => a.name.localeCompare(b.name));

for (const d of dropped) console.log(`dropped: ${d}`);
for (const m of merged) console.log(`merged: ${m}`);

// 5. Write
const out = { version: 1, source: SOURCE_LABEL, countries };
writeFileSync(OUT, JSON.stringify(out));

const points = countries.reduce(
  (n, c) => n + c.polygons.reduce((m, poly) => m + poly.reduce((k, r) => k + r.length, 0), 0), 0);
console.log(`countries: ${countries.length}, dropped: ${dropped.length}, merged: ${merged.length}`);
console.log(`points: ${points}, size: ${(statSync(OUT).size / 1024).toFixed(0)} KB`);
