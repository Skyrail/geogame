import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_EXPLORE, normaliseExplorePrefs, isDefaultExplore, exploreCard, regionLine, NEARBY_COUNT } from '../js/explore.js';
import { loadExplorePrefs, saveExplorePrefs, savePrefs, saveMapPrefs, saveThemePref, loadPrefs, readExportParts, applyImport, PREFS_KEY } from '../js/store.js';
import { buildExport, parseImport } from '../js/transfer.js';
import { countriesInRegion } from '../js/regions.js';
import { DEFAULT_SETTINGS } from '../js/settings.js';
import { country, countries, capitals } from './helpers/data.mjs';

function fakeStorage() {
  const m = new Map();
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
}

test('explore prefs: defaults are World, names On, capitals Off; bad values fall back one by one', () => {
  assert.deepEqual(DEFAULT_EXPLORE, { region: null, names: true, capitals: false });
  assert.deepEqual(normaliseExplorePrefs(null), DEFAULT_EXPLORE);
  assert.deepEqual(normaliseExplorePrefs('x'), DEFAULT_EXPLORE);
  assert.deepEqual(normaliseExplorePrefs({ region: 'europe', names: false, capitals: true }), { region: 'europe', names: false, capitals: true });
  assert.deepEqual(normaliseExplorePrefs({ region: 'atlantis', names: 'no', capitals: 1, extra: 1 }), DEFAULT_EXPLORE);
  assert.equal(isDefaultExplore(DEFAULT_EXPLORE), true);
  assert.equal(isDefaultExplore({ capitals: true }), false);
});

test('regionLine: region then continent, once when they read the same', () => {
  assert.equal(regionLine(country('KEN')), 'Eastern Africa · Africa');
  assert.equal(regionLine(country('FRA')), 'Western Europe · Europe');
  assert.ok(regionLine(country('CYP')).endsWith('Europe')); // a continent override
});

test('exploreCard: names, capital, region line and nearby (nearest first, never itself, inside the pool)', () => {
  const europe = countriesInRegion(countries, 'europe');
  const card = exploreCard(country('FRA'), { capitals, pool: europe });
  assert.equal(card.id, 'FRA');
  assert.equal(card.name, 'France');
  assert.equal(card.capital, 'Paris');
  assert.deepEqual(card.capitalLonLat, capitals.FRA.lonLat);
  assert.equal(card.regionId, 'western-europe');
  assert.equal(card.regionLine, 'Western Europe · Europe');
  assert.equal(card.nearby.length, NEARBY_COUNT);
  assert.ok(!card.nearby.some((n) => n.id === 'FRA'));
  assert.ok(card.nearby.every((n) => europe.some((c) => c.id === n.id)));
  assert.ok(card.nearby.some((n) => n.id === 'ESP' || n.id === 'DEU'));
});

test('exploreCard: stand-ins for geometry, a missing capital, and fewer neighbours than asked for', () => {
  const nearestFn = (t, pool, n) => pool.slice(0, n);
  const c = exploreCard({ id: 'XXX', name: 'Nowhere', altNames: ['Elsewhere'], subregion: 'Nope' }, { capitals: {}, pool: [{ id: 'A', name: 'A' }, { id: 'XXX', name: 'Nowhere' }], nearestFn });
  assert.equal(c.capital, null);
  assert.deepEqual(c.altNames, ['Elsewhere']);
  assert.equal(c.regionId, null);
  assert.deepEqual(c.nearby, [{ id: 'A', name: 'A' }]);
});

test('explore prefs are stored separately, only when not the defaults, and keep the other prefs', () => {
  const s = fakeStorage();
  savePrefs({ ...DEFAULT_SETTINGS, mode: 'name' }, s);
  assert.equal('explore' in JSON.parse(s.map.get(PREFS_KEY)), false);
  assert.deepEqual(loadExplorePrefs(s), DEFAULT_EXPLORE);
  saveExplorePrefs({ region: 'europe', names: false, capitals: true }, s);
  assert.deepEqual(JSON.parse(s.map.get(PREFS_KEY)).explore, { region: 'europe', names: false, capitals: true });
  assert.deepEqual(loadExplorePrefs(s), { region: 'europe', names: false, capitals: true });
  assert.equal(loadPrefs(s).mode, 'name'); // the game options are untouched
  savePrefs({ ...DEFAULT_SETTINGS, mode: 'find' }, s);
  saveMapPrefs({ projection: 'mercator', centre: null }, s);
  saveThemePref('dark', s);
  assert.deepEqual(loadExplorePrefs(s), { region: 'europe', names: false, capitals: true }); // every other save keeps it
  saveExplorePrefs(DEFAULT_EXPLORE, s);
  assert.equal('explore' in JSON.parse(s.map.get(PREFS_KEY)), false);
  s.map.set(PREFS_KEY, JSON.stringify({ v: 1, settings: {}, explore: { region: 'zzz', names: 3 } }));
  assert.deepEqual(loadExplorePrefs(s), DEFAULT_EXPLORE);
});

test('explore prefs are exported and imported with the other prefs; an old file imports unchanged', () => {
  const s = fakeStorage();
  saveExplorePrefs({ region: 'africa', names: true, capitals: true }, s);
  const parts = readExportParts(s);
  assert.deepEqual(parts.explore, { region: 'africa', names: true, capitals: true });
  const file = buildExport(parts, 'everything', new Date('2026-11-29T10:00:00Z'));
  assert.deepEqual(file.prefs.explore, { region: 'africa', names: true, capitals: true });
  const back = parseImport(JSON.stringify(file));
  assert.deepEqual(back.parts.prefs.explore, { region: 'africa', names: true, capitals: true });
  // Defaults are left out of the file, so a file without it is what an old one looks like.
  const plain = buildExport({ prefs: DEFAULT_SETTINGS, explore: DEFAULT_EXPLORE }, 'everything', new Date());
  assert.equal('explore' in plain.prefs, false);
  assert.equal('explore' in parseImport(JSON.stringify(plain)).parts.prefs, false);
  // A bad value in a file falls back to the defaults.
  const bad = { ...file, prefs: { ...file.prefs, explore: { region: 'zzz', names: 'x' } } };
  assert.deepEqual(parseImport(JSON.stringify(bad)).parts.prefs.explore, DEFAULT_EXPLORE);
  // Applying: imported explore prefs land; a file without them leaves the ones here.
  const t = fakeStorage();
  saveExplorePrefs({ region: 'asia', names: false, capitals: false }, t);
  assert.equal(applyImport({ settings: DEFAULT_SETTINGS }, t), true);
  assert.deepEqual(loadExplorePrefs(t), { region: 'asia', names: false, capitals: false });
  assert.equal(applyImport({ settings: DEFAULT_SETTINGS, explore: back.parts.prefs.explore }, t), true);
  assert.deepEqual(loadExplorePrefs(t), { region: 'africa', names: true, capitals: true });
});

test('exploreCard: also called is the data\'s altNames plus the accepted short forms, never the name itself', () => {
  const usa = exploreCard(country('USA'), { capitals, pool: [] });
  assert.ok(usa.altNames.length > 0);
  assert.ok(!usa.altNames.includes('United States'));
  assert.equal(new Set(usa.altNames).size, usa.altNames.length);
  const c = exploreCard({ id: 'Q', name: 'Q', altNames: ['A', 'Q'], subregion: '' }, { altTable: { Q: ['A', 'B'] }, nearestFn: () => [] });
  assert.deepEqual(c.altNames, ['A', 'B']);
});
