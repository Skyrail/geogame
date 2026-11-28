import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { distanceToBorderKm, pointInCountry } from '../js/geo/distance.js';
import { SHARED_NAMES } from '../tools/capital-overrides.mjs';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const { countries } = read('../data/countries.json');
const { capitals } = read('../data/capitals.json');
const key = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();

test('every country has a capital, and nothing else is listed', () => {
  assert.deepEqual(Object.keys(capitals).sort(), countries.map((c) => c.id).sort());
});

test('names are non-empty and coordinates are valid', () => {
  for (const [id, c] of Object.entries(capitals)) {
    assert.ok(c.name && c.name.trim() === c.name, `${id} name`);
    const [lon, lat] = c.lonLat;
    assert.ok(Number.isFinite(lon) && lon >= -180 && lon <= 180, `${id} lon`);
    assert.ok(Number.isFinite(lat) && lat >= -90 && lat <= 90, `${id} lat`);
  }
});

test('also names are unique and differ from the primary', () => {
  for (const [id, c] of Object.entries(capitals)) {
    const names = [c.name, ...c.also].map(key);
    assert.equal(new Set(names).size, names.length, `${id} repeats a name`);
  }
});

test('no name is shared between countries, except the ruled ones', () => {
  const owners = {};
  for (const [id, c] of Object.entries(capitals)) for (const n of [c.name, ...c.also]) (owners[key(n)] ||= []).push(id);
  for (const [n, ids] of Object.entries(owners)) {
    if (ids.length > 1) assert.deepEqual([...ids].sort(), [...(SHARED_NAMES[n] ?? [])].sort(), `"${n}" is accepted by ${ids.join(', ')}`);
  }
});

// Western Sahara's polygon is only the Sahrawi-administered strip; Laayoune lies in the part drawn as Morocco (about 170 km away).
const MAX_KM = { SAH: 200 };

test('each capital sits inside its country or within 100 km of its border', () => {
  const byId = Object.fromEntries(countries.map((c) => [c.id, c]));
  for (const [id, c] of Object.entries(capitals)) {
    const polys = byId[id].polygons;
    if (pointInCountry(c.lonLat, polys)) continue;
    const km = distanceToBorderKm(c.lonLat, polys);
    assert.ok(km <= (MAX_KM[id] ?? 100), `${id} ${c.name} is ${Math.round(km)} km from its country`);
  }
});
