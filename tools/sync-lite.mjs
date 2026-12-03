// After tools/build-ice.mjs: copy Antarctica's outline (already thinned to 0.04°, the lite tolerance) from data/countries.json into
// data/countries-lite.json, so phones draw the satellite-based outline too. Usage: node tools/sync-lite.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeMap, encodeMap } from '../js/map/data.js';

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');
const read = (f) => decodeMap(JSON.parse(readFileSync(join(DATA, f), 'utf8')));
const full = read('countries.json'), lite = read('countries-lite.json');
const from = full.territories.find((t) => t.id === 'ATA'), to = lite.territories.find((t) => t.id === 'ATA');
if (!from || !to) throw new Error('ATA is missing from the data: run tools/build-map.mjs (and build-ice.mjs) first');
to.polygons = from.polygons;
writeFileSync(join(DATA, 'countries-lite.json'), JSON.stringify(encodeMap({ ...lite, version: 1 })));
console.log(`Antarctica copied into countries-lite.json (${from.polygons.reduce((n, p) => n + p.reduce((k, r) => k + r.length, 0), 0)} points)`);
