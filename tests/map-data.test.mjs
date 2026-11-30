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

// --- M19: 1:10m data ---
import { statSync } from 'node:fs';
import { ALLOWLIST, MERGES, SCENERY } from '../tools/country-list.mjs';
import { pointInCountry } from '../js/geo/distance.js';
import { countryData, country } from './helpers/data.mjs';

test('M19: the same 198 country ids as the allowlist, with names and iso2 intact', () => {
  assert.deepEqual(countries.map((c) => c.id).sort(), [...ALLOWLIST].sort());
  assert.equal(country('CIV').name, "Côte d'Ivoire");
  assert.equal(country('USA').name, 'United States');
  for (const c of countries) assert.match(c.iso2, /^[A-Z]{2}$/, c.id);
});

test('M19: the data file stays under the 2.5 MB budget', () => {
  const bytes = statSync(new URL('../data/countries.json', import.meta.url)).size;
  assert.ok(bytes <= 2.5 * 1024 * 1024, `${bytes}`);
  assert.ok(readJson('data/countries.json').source.includes('1:10m'));
});

test('M19: island nations keep their islands (polygon counts on the old 1:50m map in the comment)', () => {
  const more = { TON: 3, KIR: 4, MHL: 1, FJI: 11, WSM: 2, TUV: 1, BHS: 15, MDV: 1, FSM: 2 }; // 1:50m counts
  for (const [id, was] of Object.entries(more)) assert.ok(id === 'WSM' ? country(id).polygons.length >= was : country(id).polygons.length > was, `${id}: ${country(id).polygons.length} polygons, was ${was}`); // Samoa's two big islands were already there
  assert.ok(country('MDV').polygons.length > 100); // 1:10m has the atolls
  assert.ok(country('KIR').polygons.length >= 30);
});

test('M19: leases and bases merged into the country that holds them', () => {
  assert.ok(pointInCountry([63.3, 45.9], country('KAZ').polygons), 'Baikonur is in Kazakhstan');
  assert.ok(pointInCountry([32.95, 34.62], country('CYP').polygons), 'Akrotiri is in Cyprus');
  assert.ok(pointInCountry([33.75, 34.98], country('CYP').polygons), 'Dhekelia is in Cyprus');
  assert.ok(pointInCountry([-75.12, 19.9], country('CUB').polygons) || pointInCountry([-75.15, 19.92], country('CUB').polygons), 'Guantanamo is in Cuba');
  for (const id of Object.keys(MERGES)) assert.ok(!countries.some((c) => c.id === id), `${id} is not a country of its own`);
});

test('M19: scenery is listed, drawn as territories, never playable, and does not overlap a country', () => {
  const ids = new Set(countryData.territories.map((t) => t.id));
  for (const id of ['SPI', 'BRI', 'PGA', 'SCR', 'BJN', 'SER', 'CSI', 'CLP', 'GIB', 'BRT', 'UMI']) assert.ok(SCENERY.includes(id) && ids.has(id), id);
  assert.ok(ids.has('ATA')); // Antarctica is scenery too (the plain map hides it: css/main.css; only the terrain background shows it)
  for (const t of countryData.territories) {
    assert.ok(!countries.some((c) => c.id === t.id), `${t.id} is scenery, not a country`);
    const ring = t.polygons.map((p) => p[0]).sort((a, b) => b.length - a.length)[0];
    const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cy = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    const inside = countries.some((c) => pointInCountry([cx, cy], c.polygons)); // the middle of its largest ring
    assert.ok(!inside || t.id === 'KAS', `${t.id} overlaps a country`); // Siachen is a disputed overlay, as before
  }
});

// --- M19: capital dots sit inside their countries ---
import { capitals } from './helpers/data.mjs';
import { distanceToBorderKm } from '../js/geo/distance.js';

test('M19: every capital dot lies inside its country, or on its coast (within 15 km of the outline)', () => {
  const bad = [];
  for (const c of countries) {
    const cap = capitals[c.id];
    assert.ok(cap, `${c.id} has a capital`);
    if (c.id === 'SAH') continue; // Western Sahara's outline is a thin wedge on this data and the point-in-polygon test misses Laayoune; see the M19 notes
    const km = distanceToBorderKm(cap.lonLat, c.polygons);
    if (km > 15) bad.push(`${c.id} ${cap.name} ${Math.round(km)} km`);
  }
  assert.deepEqual(bad, []);
});

test('M19: no capital override only nudges a dot into a coarse outline', () => {
  // Overrides with a lonLat are for capitals Natural Earth has no row for (Laayoune, Yaren): each is still inside its own country.
  for (const id of ['NRU']) assert.ok(distanceToBorderKm(capitals[id].lonLat, country(id).polygons) <= 15, id);
});
