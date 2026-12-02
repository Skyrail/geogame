import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countryData as data } from './helpers/data.mjs';

const { countries } = data;

test('exactly 198 countries', () => {
  assert.equal(countries.length, 198);
});

test('ids are unique', () => {
  assert.equal(new Set(countries.map((c) => c.id)).size, countries.length);
});

test('every country has a valid ring of at least 4 points', () => {
  for (const c of countries) {
    assert.ok(c.polygons.length > 0, `${c.id} has no polygons`);
    const outer = c.polygons.flatMap((poly) => poly[0]);
    assert.ok(outer.length >= 4, `${c.id} has no outer ring`);
    for (const poly of c.polygons) {
      for (const ring of poly) assert.ok(ring.length >= 4, `${c.id} has a ring under 4 points`);
    }
  }
});

test('every iso2 is two letters, and Kosovo is XK', () => {
  for (const c of countries) assert.match(c.iso2, /^[A-Z]{2}$/, `${c.id}: ${c.iso2}`);
  assert.equal(countries.find((c) => c.id === 'KOS').iso2, 'XK');
});

test('microstates are present', () => {
  for (const id of ['VAT', 'MCO', 'NRU', 'TUV']) assert.ok(countries.some((c) => c.id === id), id);
});

test('records the data source', () => {
  assert.match(data.source, /Natural Earth/);
});

test('territories are decorative: unique, valid, and not countries', () => {
  const ids = new Set(countries.map((c) => c.id));
  const tIds = data.territories.map((t) => t.id);
  assert.equal(new Set(tIds).size, tIds.length);
  assert.ok(tIds.includes('GRL'), 'Greenland is drawn');
  assert.ok(tIds.includes('ATA'), 'Antarctica is in the data as scenery (the plain map hides it with CSS; the terrain background dims it)');
  for (const t of data.territories) {
    assert.ok(!ids.has(t.id), `${t.id} is also a country`);
    assert.ok(t.polygons.every((poly) => poly.every((r) => r.length >= 4)), t.id);
  }
});

test('every country has a subregion, and none are open-ocean', () => {
  for (const c of countries) {
    assert.ok(typeof c.subregion === 'string' && c.subregion.length > 0, `${c.id} has no subregion`);
    assert.ok(!c.subregion.startsWith('Seven seas'), `${c.id}: ${c.subregion}`);
  }
});

// France's overseas departments are scenery (like Greenland for Denmark), so they don't count as France for distances or framing.
test('France is mainland France and Corsica only; its overseas departments are scenery', async () => {
  const { countries, territories } = (await import('./helpers/data.mjs')).countryData;
  const fra = countries.find((c) => c.id === 'FRA');
  for (const poly of fra.polygons) for (const [lon, lat] of poly[0]) assert.ok(lon > -10 && lon < 15 && lat > 40 && lat < 52, `${lon},${lat}`);
  assert.ok(territories.some((t) => t.id === 'FRX' && t.polygons.length >= 5));
});

// Merged features have their shared borders dissolved: no ring in Kazakhstan (Baikonur), one outline for Somalia and Cyprus.
test('merged pieces are one outline: Somalia, Cyprus, Kazakhstan and Cuba have no hole where a piece was folded in', async () => {
  const { countries } = (await import('./helpers/data.mjs')).countryData;
  const get = (id) => countries.find((c) => c.id === id);
  assert.equal(get('SOM').polygons.length, 1); // Somaliland is not a second shape
  assert.equal(get('CYP').polygons.length, 1);
  for (const id of ['SOM', 'CYP', 'KAZ', 'CUB']) assert.ok(get(id).polygons.every((p) => p.length === 1), `${id} has a hole`);
});

// Antarctica is scenery like Greenland: in the data (for the terrain background to dim), hidden in the plain map by the CSS.
test('Antarctica and Greenland are scenery (territories), not countries', async () => {
  const { countries, territories } = (await import('./helpers/data.mjs')).countryData;
  for (const id of ['ATA', 'GRL']) {
    assert.ok(territories.some((t) => t.id === id && t.polygons.length > 0), id);
    assert.ok(!countries.some((c) => c.id === id), id);
  }
  assert.equal(countries.length, 198);
});

test('Antarctica is the outline the satellite picture shows (tools/build-ice.mjs): one ring round the pole, closed along it when drawn, and all of it south of 60°S', async () => {
  const { territories } = (await import('./helpers/data.mjs')).countryData;
  const ata = territories.find((t) => t.id === 'ATA');
  const rings = ata.polygons.flat();
  const polar = rings.filter((r) => Math.abs(r[r.length - 2][0] - r[0][0]) > 300); // first and last (before the repeated first) a world apart
  assert.equal(polar.length, 1);
  assert.equal(polar[0][0][0], -180);
  assert.equal(polar[0][polar[0].length - 2][0], 180);
  assert.ok(rings.every((r) => r.every(([, lat]) => lat <= -60 + 1e-9)));
  assert.ok(Math.max(...rings.flat().map(([, lat]) => lat)) > -63); // the peninsula's tip, and the shelves' edges, are in it
});
