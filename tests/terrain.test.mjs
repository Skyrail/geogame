import { test } from 'node:test';
import assert from 'node:assert/strict';
import { terrainName, terrainUrl, normaliseTerrain, TERRAIN_QUALITIES } from '../js/map/terrain.js';
import { normaliseMapPrefs } from '../js/map-prefs.js';
import { savePrefs, saveMapPrefs, loadMapPrefs, PREFS_KEY } from '../js/store.js';
import { DEFAULT_SETTINGS } from '../js/settings.js';
import { PROJECTIONS, CENTRE_IDS } from '../js/map/projections/index.js';

function fakeStorage() {
  const m = new Map();
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
}

test('one image per projection and centre, named from them; unknown values fall back like the map does', () => {
  assert.equal(terrainName('equal-earth'), 'equal-earth.webp');
  assert.equal(terrainName('mercator', 'pacific'), 'mercator-pacific.webp');
  assert.equal(terrainName('nonsense', 'nowhere'), 'equal-earth.webp');
  const names = TERRAIN_QUALITIES.flatMap((q) => Object.keys(PROJECTIONS).flatMap((p) => [null, ...CENTRE_IDS].map((c) => terrainName(p, c, q))));
  assert.equal(new Set(names).size, names.length); // standard and light never share a file
  assert.match(terrainUrl('winkel-tripel', 'pacific'), /\/terrain\/winkel-tripel-pacific\.webp$/);
  assert.equal(terrainName('mercator', 'pacific', 'light'), 'light/mercator-pacific.webp');
  assert.match(terrainUrl('equal-earth', null, 'light'), /\/terrain\/light\/equal-earth\.webp$/);
});

test('the terrain pref is in the map prefs only when on, so old records are unchanged', () => {
  assert.deepEqual(normaliseMapPrefs({ projection: 'mercator' }), { projection: 'mercator', centre: null });
  assert.deepEqual(normaliseMapPrefs({ terrain: false }), { projection: 'equal-earth', centre: null });
  assert.deepEqual(normaliseMapPrefs({ terrain: 'yes' }), { projection: 'equal-earth', centre: null });
  assert.deepEqual(normaliseMapPrefs({ terrain: 'standard' }), { projection: 'equal-earth', centre: null, terrain: 'standard' });
  assert.deepEqual(normaliseMapPrefs({ terrain: 'light' }), { projection: 'equal-earth', centre: null, terrain: 'light' });
  assert.deepEqual(normaliseMapPrefs({ terrain: true }), { projection: 'equal-earth', centre: null, terrain: 'standard' }); // the first version of the pref
  assert.deepEqual(['standard', 'light', true, false, 'x', null, 1].map(normaliseTerrain), ['standard', 'light', 'standard', null, null, null, null]);
  const s = fakeStorage();
  savePrefs(DEFAULT_SETTINGS, s);
  assert.equal('map' in JSON.parse(s.map.get(PREFS_KEY)), false);
  saveMapPrefs({ projection: 'equal-earth', centre: null, terrain: 'light' }, s); // terrain alone is worth storing
  assert.deepEqual(loadMapPrefs(s), { projection: 'equal-earth', centre: null, terrain: 'light' });
  saveMapPrefs({ projection: 'equal-earth', centre: null }, s);
  assert.equal('map' in JSON.parse(s.map.get(PREFS_KEY)), false);
});
