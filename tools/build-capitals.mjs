// One-off: Natural Earth populated places → data/capitals.json (a capital for each of the 198 countries).
// Usage:
//   curl -sSL -o tools/source/ne_10m_populated_places_simple.geojson \
//     https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places_simple.geojson
//   node tools/build-capitals.mjs tools/source/ne_10m_populated_places_simple.geojson
// A country's capital is its one `Admin-0 capital` row with adm0cap = 1, unless tools/capital-overrides.mjs rules otherwise.
// The script lists every country with no capital or several and exits non-zero, so nothing is guessed.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeMap } from '../js/map/data.js';
import { CAPITAL_OVERRIDES } from './capital-overrides.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_LABEL = 'Natural Earth 1:10m populated places (simple), natural-earth-vector (public domain), with hand rulings from tools/capital-overrides.mjs';
const NE_IDS = { SDS: 'SSD' }; // our id → the id Natural Earth uses
const CAPITAL_CLASSES = new Set(['Admin-0 capital', 'Admin-0 capital alt', 'Admin-0 region capital']);
const round = (x) => Math.round(x * 100) / 100;
const key = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();

const file = process.argv[2];
if (!file) { console.error('Usage: node tools/build-capitals.mjs <ne_10m_populated_places_simple.geojson>'); process.exit(2); }
const places = JSON.parse(readFileSync(file, 'utf8')).features.map((f) => f.properties);
const { countries } = decodeMap(JSON.parse(readFileSync(join(root, 'data/countries.json'), 'utf8')));

const rowsFor = (id) => places.filter((p) => CAPITAL_CLASSES.has(p.featurecla) && p.adm0_a3 === (NE_IDS[id] ?? id));
const point = (p) => [round(p.longitude), round(p.latitude)];
const problems = [];
const capitals = {};

for (const { id, name: countryName } of countries) {
  const rows = rowsFor(id);
  const o = CAPITAL_OVERRIDES[id];
  let name, lonLat;
  if (o) {
    name = o.name;
    if (o.lonLat) lonLat = o.lonLat;
    else {
      const wanted = key(o.from ?? o.name);
      const row = rows.find((p) => key(p.name) === wanted || key(p.nameascii ?? '') === wanted);
      if (row) lonLat = point(row);
      else problems.push(`${id} ${countryName}: no Natural Earth row called "${o.from ?? o.name}" (rows: ${rows.map((p) => p.name).join(', ') || 'none'})`);
    }
  } else {
    const plain = rows.filter((p) => p.featurecla === 'Admin-0 capital' && p.adm0cap === 1);
    if (plain.length !== 1) problems.push(`${id} ${countryName}: ${plain.length} candidate capitals (${plain.map((p) => p.name).join(', ') || 'none'}); add an override`);
    else { name = plain[0].name.replace(/\s+/g, ' '); lonLat = point(plain[0]); }
  }
  if (name && lonLat) capitals[id] = { name, lonLat, also: o?.also ?? [] };
}
for (const id of Object.keys(CAPITAL_OVERRIDES)) if (!countries.some((c) => c.id === id)) problems.push(`override for unknown country id ${id}`);

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
writeFileSync(join(root, 'data/capitals.json'), JSON.stringify({ version: 1, source: SOURCE_LABEL, capitals }, null, 1) + '\n');
console.log(`Wrote ${Object.keys(capitals).length} capitals to data/capitals.json`);
