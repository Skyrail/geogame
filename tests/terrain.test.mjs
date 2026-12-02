import { test } from 'node:test';
import assert from 'node:assert/strict';
import { terrainName, terrainBase, terrainRoot, TERRAIN_META, tilePath, normaliseTerrain, TERRAIN_QUALITIES, TERRAIN_DENSE_ZOOM, TERRAIN_MAX_ZOOM, terrainMaxZoom, terrainSettings } from '../js/map/terrain.js';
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

test('terrainRoot: a build names the folder in a meta tag (resolved against the page); from source it is terrain/ beside the code', () => {
  const doc = (content) => ({
    baseURI: 'https://geo.30kft.co.uk/index.html',
    querySelector: (sel) => (content && sel === `meta[name="${TERRAIN_META}"]` ? { getAttribute: (a) => (a === 'content' ? content : null) } : null),
  });
  assert.equal(terrainRoot(doc('terrain/abc1234/')), 'https://geo.30kft.co.uk/terrain/abc1234/');
  assert.equal(terrainBase('mercator', 'pacific', terrainRoot(doc('terrain/abc1234/'))), 'https://geo.30kft.co.uk/terrain/abc1234/mercator-pacific/');
  const sub = { ...doc('terrain/local/'), baseURI: 'http://localhost:8081/geogame/' }; // e2e:dist serves the build under a sub-path
  assert.equal(terrainRoot(sub), 'http://localhost:8081/geogame/terrain/local/');
  for (const d of [doc(null), undefined, {}]) {
    assert.equal(terrainRoot(d), new URL('../terrain/', new URL('../js/', import.meta.url)).href); // repo root terrain/
  }
});

test('the two qualities are caps on the same tiles: light is one level coarser, at a pixel ratio of 1', () => {
  assert.deepEqual(TERRAIN_QUALITIES, ['standard', 'light']);
  const std = terrainSettings('standard', 'winkel-tripel'), light = terrainSettings('light', 'winkel-tripel');
  assert.equal(std.maxZoom, 6);
  assert.equal(light.maxZoom, 5);
  assert.equal(std.dense, TERRAIN_DENSE_ZOOM);
  assert.ok(light.dpr <= std.dpr && light.cache < std.cache);
});

test('only Winkel Tripel has the finest level; Mercator stops at the complete levels; an unknown projection is Winkel', () => {
  assert.equal(terrainMaxZoom('winkel-tripel'), 6);
  assert.equal(terrainMaxZoom('mercator'), TERRAIN_DENSE_ZOOM);
  assert.equal(terrainMaxZoom('equal-earth'), 6); // falls back to the default projection, like the map does
  assert.equal(terrainSettings('light', 'mercator').maxZoom, TERRAIN_DENSE_ZOOM - 1);
  assert.ok(Object.values(TERRAIN_MAX_ZOOM).every((z) => z >= TERRAIN_DENSE_ZOOM));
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
