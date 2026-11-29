import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeRing, decodeRing, encodeMap, decodeMap } from '../js/map/data.js';
import { readJson, countries } from './helpers/data.mjs';

const ring = [[0, 0], [1.5, 0], [1.5, 2.25], [0, 2.25], [0, 0]];

test('a ring round-trips through the delta encoding, and the closing point is not stored', () => {
  const flat = encodeRing(ring);
  assert.deepEqual(flat, [0, 0, 1500, 0, 0, 2250, -1500, 0]); // 4 points, first absolute, then differences (thousandths)
  assert.deepEqual(decodeRing(flat), ring);
});

test('negative coordinates, longitudes past 180 and 3-decimal values survive exactly', () => {
  const r = [[-179.999, -85.051], [190.27, 64.333], [-0.001, 0.001], [-179.999, -85.051]];
  assert.deepEqual(decodeRing(encodeRing(r)), r);
});

test('empty and single-point cases', () => {
  assert.deepEqual(decodeRing([]), []);
  assert.deepEqual(decodeRing(encodeRing([[5, 6], [5, 6]])), [[5, 6], [5, 6]]);
  assert.throws(() => encodeRing([[0, 0], [1, 1]]), /closed/);
  assert.throws(() => encodeRing([]), /closed/);
});

test('a map file round-trips; version 1 passes straight through; anything else throws', () => {
  const v1 = { version: 1, source: 'x', countries: [{ id: 'AAA', name: 'A', polygons: [[ring, ring]] }], territories: [{ id: 'T', polygons: [[ring]] }] };
  const v2 = encodeMap(v1);
  assert.equal(v2.version, 2);
  assert.ok(Array.isArray(v2.countries[0].polygons[0][0]) && typeof v2.countries[0].polygons[0][0][0] === 'number');
  const back = decodeMap(JSON.parse(JSON.stringify(v2)));
  assert.deepEqual(back.countries, v1.countries);
  assert.deepEqual(back.territories, v1.territories);
  assert.deepEqual(decodeMap(v1).countries, v1.countries);
  assert.deepEqual(decodeMap({ version: 1, countries: [] }).territories, []);
  assert.throws(() => decodeMap({ version: 3, countries: [] }), /version/);
  assert.throws(() => decodeMap(null), /not a map/);
  assert.throws(() => decodeMap({ version: 2 }), /not a map/);
});

test('data/countries.json is version 2 and decodes to closed rings of numbers', () => {
  assert.equal(readJson('data/countries.json').version, 2);
  for (const c of countries) for (const poly of c.polygons) for (const r of poly) {
    assert.ok(r.length >= 4, c.id);
    assert.deepEqual(r[0], r[r.length - 1], `${c.id} ring is closed`);
    assert.ok(r.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])), c.id);
  }
});
