import { test } from 'node:test';
import assert from 'node:assert/strict';
import { terrainName, terrainBase, tilePath, normaliseTerrain, TERRAIN_QUALITIES, TERRAIN_LEVELS, TERRAIN_MAX_ZOOM } from '../js/map/terrain.js';
import { normaliseMapPrefs } from '../js/map-prefs.js';
import { savePrefs, saveMapPrefs, loadMapPrefs, PREFS_KEY } from '../js/store.js';
import { DEFAULT_SETTINGS } from '../js/settings.js';
import { PROJECTIONS, CENTRE_IDS } from '../js/map/projections/index.js';

function fakeStorage() {
  const m = new Map();
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
}

test('one folder of tiles per projection and centre, named from them; unknown values fall back like the map does', () => {
  assert.equal(terrainName('winkel-tripel'), 'winkel-tripel');
  assert.equal(terrainName('mercator', 'pacific'), 'mercator-pacific');
  assert.equal(terrainName('nonsense', 'nowhere'), 'winkel-tripel');
  assert.equal(terrainName('equal-earth'), 'winkel-tripel'); // dropped
  const names = Object.keys(PROJECTIONS).flatMap((p) => [null, ...CENTRE_IDS].map((c) => terrainName(p, c)));
  assert.equal(new Set(names).size, names.length);
  assert.match(terrainBase('winkel-tripel', 'pacific'), /\/terrain\/winkel-tripel-pacific\/$/);
  assert.equal(tilePath(3, 5, 2), '3/5/2.webp');
});

test('the two qualities are caps on the same tiles: light is one level coarser, at a pixel ratio of 1', () => {
  assert.deepEqual(TERRAIN_QUALITIES, ['standard', 'light']);
  assert.equal(TERRAIN_LEVELS.standard.maxZoom, TERRAIN_MAX_ZOOM);
  assert.equal(TERRAIN_LEVELS.light.maxZoom, TERRAIN_MAX_ZOOM - 1);
  assert.ok(TERRAIN_LEVELS.light.dpr <= TERRAIN_LEVELS.standard.dpr && TERRAIN_LEVELS.light.cache < TERRAIN_LEVELS.standard.cache);
});

test('the terrain pref is in the map prefs only when on, so old records are unchanged', () => {
  assert.deepEqual(normaliseMapPrefs({ projection: 'mercator' }), { projection: 'mercator', centre: null });
  assert.deepEqual(normaliseMapPrefs({ terrain: false }), { projection: 'winkel-tripel', centre: null });
  assert.deepEqual(normaliseMapPrefs({ terrain: 'yes' }), { projection: 'winkel-tripel', centre: null });
  assert.deepEqual(normaliseMapPrefs({ terrain: 'standard' }), { projection: 'winkel-tripel', centre: null, terrain: 'standard' });
  assert.deepEqual(normaliseMapPrefs({ terrain: 'light' }), { projection: 'winkel-tripel', centre: null, terrain: 'light' });
  assert.deepEqual(normaliseMapPrefs({ terrain: true }), { projection: 'winkel-tripel', centre: null, terrain: 'standard' }); // the first version of the pref
  assert.deepEqual(['standard', 'light', true, false, 'x', null, 1].map(normaliseTerrain), ['standard', 'light', 'standard', null, null, null, null]);
  const s = fakeStorage();
  savePrefs(DEFAULT_SETTINGS, s);
  assert.equal('map' in JSON.parse(s.map.get(PREFS_KEY)), false);
  saveMapPrefs({ projection: 'winkel-tripel', centre: null, terrain: 'light' }, s); // terrain alone is worth storing
  assert.deepEqual(loadMapPrefs(s), { projection: 'winkel-tripel', centre: null, terrain: 'light' });
  saveMapPrefs({ projection: 'winkel-tripel', centre: null }, s);
  assert.equal('map' in JSON.parse(s.map.get(PREFS_KEY)), false);
});
