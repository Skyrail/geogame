import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { decodeMap, mapFile, MAP_FILES } from '../js/map/data.js';

const load = (f) => decodeMap(JSON.parse(readFileSync(fileURLToPath(new URL(`../data/${f}`, import.meta.url)), 'utf8')));
const points = (m) => m.countries.reduce((n, c) => n + c.polygons.reduce((k, p) => k + p.reduce((j, r) => j + r.length, 0), 0), 0);

test('phones get the lighter outlines, other devices the full ones, and ?map= overrides either', () => {
  assert.equal(mapFile({ coarse: true }), 'countries-lite.json');
  assert.equal(mapFile({ coarse: false }), 'countries.json');
  assert.equal(mapFile({ coarse: true, param: 'full' }), 'countries.json');
  assert.equal(mapFile({ coarse: false, param: 'lite' }), 'countries-lite.json');
  assert.equal(mapFile({ coarse: true, param: 'nonsense' }), 'countries-lite.json');
  assert.deepEqual(Object.values(MAP_FILES).sort(), ['countries-lite.json', 'countries.json']);
});

test('the lighter file is the same map: every country, name, code, subregion and island, with far fewer points', () => {
  const full = load('countries.json'), lite = load('countries-lite.json');
  assert.equal(lite.countries.length, 198);
  full.countries.forEach((c, i) => {
    const l = lite.countries[i];
    assert.deepEqual([l.id, l.name, l.iso2, l.subregion, l.polygons.length], [c.id, c.name, c.iso2, c.subregion, c.polygons.length], c.id);
  });
  assert.equal(lite.territories.length, full.territories.length);
  assert.ok(points(lite) < points(full) * 0.5, `${points(lite)} vs ${points(full)} points`);
});
