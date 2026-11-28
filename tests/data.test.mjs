import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../data/countries.json', import.meta.url), 'utf8'));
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
  assert.ok(!tIds.includes('ATA'), 'Antarctica is not drawn');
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
