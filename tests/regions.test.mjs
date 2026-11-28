import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CONTINENTS, REGIONS, CONTINENT_OVERRIDES, REGION_IDS, regionIds, regionOf, continentOf, regionOptions,
  countriesInRegion, restorePool, regionLabel, hasMixedSubregions,
} from '../js/regions.js';

const { countries } = JSON.parse(readFileSync(new URL('../data/countries.json', import.meta.url)));
const byId = new Map(countries.map((c) => [c.id, c]));
const dataSubregions = [...new Set(countries.map((c) => c.subregion))];
const ids = (list) => new Set(list.map((c) => c.id));

test('every UN subregion in the data is in exactly one region; none is made up', () => {
  const listed = REGIONS.flatMap((r) => r.subregions);
  for (const s of dataSubregions) assert.equal(listed.filter((x) => x === s).length, 1, `subregion "${s}" must be in exactly one region`);
  for (const s of listed) assert.ok(dataSubregions.includes(s), `"${s}" is not a subregion in the data`);
});

test('every region names a real continent; every continent has a region', () => {
  const continentIds = CONTINENTS.map((c) => c.id);
  for (const r of REGIONS) assert.ok(continentIds.includes(r.continent), `region ${r.id} has unknown continent "${r.continent}"`);
  for (const c of CONTINENTS) assert.ok(REGIONS.some((r) => r.continent === c.id), `continent ${c.id} has no region`);
});

test('ids are unique across continents and regions, and look like slugs', () => {
  const all = [...CONTINENTS.map((c) => c.id), ...REGIONS.map((r) => r.id)];
  assert.equal(new Set(all).size, all.length, 'duplicate id');
  for (const id of all) assert.match(id, /^[a-z]+(-[a-z]+)*$/, `"${id}" is not a slug`);
});

test('REGION_IDS is every continent and region id', () => {
  assert.deepEqual(new Set(REGION_IDS), new Set([...CONTINENTS.map((c) => c.id), ...REGIONS.map((r) => r.id)]));
  assert.equal(REGION_IDS.length, new Set(REGION_IDS).size);
});

test('every country is in exactly one region and one continent; sizes add up', () => {
  for (const c of countries) {
    assert.ok(regionOf(c), `${c.id} has no region`);
    assert.ok(continentOf(c), `${c.id} has no continent`);
    assert.equal(REGIONS.filter((r) => countriesInRegion(countries, r.id).includes(c)).length, 1, `${c.id} regions`);
    assert.equal(CONTINENTS.filter((k) => countriesInRegion(countries, k.id).includes(c)).length, 1, `${c.id} continents`);
  }
  const total = (list) => list.reduce((n, x) => n + countriesInRegion(countries, x.id).length, 0);
  assert.equal(total(REGIONS), countries.length);
  assert.equal(total(CONTINENTS), countries.length);
});

test('overrides move the continent, never the region', () => {
  for (const [id, continent] of Object.entries(CONTINENT_OVERRIDES)) {
    const c = byId.get(id);
    assert.ok(c, `override ${id} is not a country`);
    assert.ok(CONTINENTS.some((k) => k.id === continent), `override ${id} → unknown continent`);
    assert.equal(continentOf(c), continent);
    assert.ok(ids(countriesInRegion(countries, continent)).has(id));
    const home = REGIONS.find((r) => r.subregions.includes(c.subregion));
    assert.equal(regionOf(c), home.id);
    assert.ok(ids(countriesInRegion(countries, home.id)).has(id));
  }
});

test('regionOptions: counts match, order is continents then regions by continent', () => {
  const opts = regionOptions(countries);
  assert.equal(opts.length, CONTINENTS.length + REGIONS.length);
  for (const o of opts) assert.equal(o.count, countriesInRegion(countries, o.id).length);
  assert.deepEqual(opts.slice(0, CONTINENTS.length).map((o) => o.kind), CONTINENTS.map(() => 'continent'));
  const regionPart = opts.slice(CONTINENTS.length);
  assert.ok(regionPart.every((o) => o.kind === 'region'));
  const order = CONTINENTS.map((c) => c.id);
  const idx = regionPart.map((o) => order.indexOf(o.continent));
  assert.deepEqual(idx, [...idx].sort((a, b) => a - b), 'regions are grouped by continent');
  assert.deepEqual(new Set(opts.map((o) => o.id)), new Set(REGION_IDS));
});

test('every region has 6 or more countries', () => {
  for (const r of REGIONS) assert.ok(countriesInRegion(countries, r.id).length >= 6, `${r.id} is too small`);
});

test('the four overridden countries: Europe, not Asia; Turkey stays in Asia', () => {
  for (const id of ['CYP', 'GEO', 'ARM', 'AZE']) {
    assert.ok(ids(countriesInRegion(countries, 'europe')).has(id));
    assert.ok(!ids(countriesInRegion(countries, 'asia')).has(id));
    assert.ok(ids(countriesInRegion(countries, 'western-asia')).has(id));
  }
  assert.ok(ids(countriesInRegion(countries, 'asia')).has('TUR'));
});

test('unknown id, null and undefined → all countries; labels', () => {
  for (const id of ['atlantis', null, undefined, '']) assert.equal(countriesInRegion(countries, id).length, countries.length);
  assert.equal(regionLabel(null), 'World');
  assert.equal(regionLabel('atlantis'), 'World');
  assert.equal(regionLabel('europe'), 'Europe');
  assert.equal(regionLabel('western-africa'), 'Western Africa');
});

test('hasMixedSubregions follows the data: true exactly when the choice spans several UN subregions', () => {
  for (const id of REGION_IDS) {
    const subs = new Set(countriesInRegion(countries, id).map((c) => c.subregion));
    assert.equal(hasMixedSubregions(countries, id), subs.size > 1, id);
  }
  assert.equal(hasMixedSubregions(countries, null), true);
  // Rule: a region listing a single subregion is never mixed; every continent holds several subregions.
  for (const r of REGIONS.filter((x) => x.subregions.length === 1)) assert.equal(hasMixedSubregions(countries, r.id), false, r.id);
  for (const k of CONTINENTS) assert.equal(hasMixedSubregions(countries, k.id), true, k.id);
});

// --- The helpers don't depend on the real data: a tiny fake table ---
const fake = {
  continents: [{ id: 'north', label: 'North' }, { id: 'south', label: 'South' }],
  regions: [
    { id: 'cold', label: 'Cold', continent: 'north', subregions: ['Ice', 'Snow'] },
    { id: 'hot', label: 'Hot', continent: 'south', subregions: ['Sand'] },
  ],
  overrides: { C: 'south' },
};
const fakeCountries = [
  { id: 'A', subregion: 'Ice' },
  { id: 'B', subregion: 'Snow' },
  { id: 'C', subregion: 'Snow' },
  { id: 'D', subregion: 'Sand' },
];

test('fake table: membership, overrides, options, labels, hints', () => {
  assert.equal(regionOf(fakeCountries[2], fake), 'cold');
  assert.equal(continentOf(fakeCountries[2], fake), 'south');
  assert.deepEqual([...ids(countriesInRegion(fakeCountries, 'cold', fake))], ['A', 'B', 'C']);
  assert.deepEqual([...ids(countriesInRegion(fakeCountries, 'south', fake))], ['C', 'D']);
  assert.equal(countriesInRegion(fakeCountries, 'nowhere', fake).length, 4);
  assert.deepEqual(regionOptions(fakeCountries, fake).map((o) => [o.id, o.kind, o.count]),
    [['north', 'continent', 2], ['south', 'continent', 2], ['cold', 'region', 3], ['hot', 'region', 1]]);
  assert.deepEqual(regionIds(fake), ['north', 'south', 'cold', 'hot']);
  assert.equal(regionLabel('hot', fake), 'Hot');
  assert.equal(hasMixedSubregions(fakeCountries, 'cold', fake), true);
  assert.equal(hasMixedSubregions(fakeCountries, 'hot', fake), false);
});

test('restorePool: the region plus saved ids outside it; World and non-arrays are plain', () => {
  const region = countriesInRegion(countries, 'western-africa');
  const pool = restorePool(countries, 'western-africa');
  assert.deepEqual(pool.map((c) => c.id), region.map((c) => c.id));
  const extra = restorePool(countries, 'western-africa', ['FRA', region[0].id, 'NOPE']);
  assert.deepEqual(extra.map((c) => c.id), [...region.map((c) => c.id), 'FRA']);
  assert.equal(restorePool(countries, null, ['FRA']), countries);
  assert.deepEqual(restorePool(countries, 'western-africa', 'FRA').map((c) => c.id), region.map((c) => c.id));
});
