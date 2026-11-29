import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countries } from './helpers/data.mjs';
import {
  ALT_NAMES, AMBIGUOUS, normaliseName, allowedEdits, editDistance, matchCountry, filterCountries,
} from '../js/names.js';

const ids = new Set(countries.map((c) => c.id));
const namesOf = (c) => [c.name, ...(c.altNames ?? []), ...(ALT_NAMES[c.id] ?? [])];
const match = (t) => matchCountry(t, countries);

test('normaliseName', () => {
  assert.equal(normaliseName('São Tomé & Príncipe'), 'sao tome and principe');
  assert.equal(normaliseName('  The   Gambia '), 'gambia');
  assert.equal(normaliseName('St. Lucia'), 'saint lucia');
  assert.equal(normaliseName("Côte d'Ivoire"), 'cote d ivoire');
  assert.equal(normaliseName('Guinea-Bissau'), 'guinea bissau');
  assert.equal(normaliseName(''), '');
  assert.equal(normaliseName(null), '');
});

test('allowedEdits by length', () => {
  assert.deepEqual([4, 5, 9, 10, 20].map((n) => allowedEdits('a'.repeat(n))), [0, 1, 1, 2, 2]);
});

test('editDistance counts a swap as one edit', () => {
  assert.equal(editDistance('ab', 'ba'), 1);
  assert.equal(editDistance('kitten', 'sitting'), 3);
  assert.equal(editDistance('', 'abc'), 3);
});

test('ALT_NAMES: keys are country ids, names are unique to their country', () => {
  const owner = new Map();
  for (const c of countries) {
    for (const n of [c.name, ...(c.altNames ?? [])]) owner.set(normaliseName(n), c.id);
  }
  for (const [id, names] of Object.entries(ALT_NAMES)) {
    assert.ok(ids.has(id), `${id} is not a country id`);
    for (const n of names) {
      const key = normaliseName(n);
      assert.ok(key, `${n} normalises to nothing`);
      assert.ok(!owner.has(key), `${n} is already a name of ${owner.get(key)}`);
      owner.set(key, id);
    }
  }
});

test('AMBIGUOUS: not a country name, ids exist', () => {
  const all = new Set(countries.flatMap((c) => namesOf(c).map(normaliseName)));
  for (const [key, list] of Object.entries(AMBIGUOUS)) {
    assert.equal(normaliseName(key), key);
    assert.ok(!all.has(key), `${key} is also a country name`);
    assert.ok(list.length > 1 && list.every((id) => ids.has(id)));
  }
});

test('every display name and alt name matches its own country', () => {
  for (const c of countries) {
    for (const n of namesOf(c)) assert.deepEqual(match(n), { type: 'match', id: c.id }, n);
  }
});

test('one typo in a 5+ letter name still matches, unless another country is as close', () => {
  const index = countries.flatMap((c) => namesOf(c).map((n) => ({ id: c.id, norm: normaliseName(n) })));
  const closeToOther = (text, id) => index.some((e) => e.id !== id && editDistance(text, e.norm) <= Math.min(1, allowedEdits(e.norm)));
  for (const c of countries) {
    for (const name of namesOf(c)) {
      const norm = normaliseName(name);
      if (norm.length < 5) continue;
      const mid = Math.floor(norm.length / 2);
      const typos = [norm.slice(0, mid) + norm.slice(mid + 1), norm.slice(0, mid) + norm[mid + 1] + norm[mid] + norm.slice(mid + 2)];
      for (const typo of typos) {
        const r = match(typo);
        if (r.type === 'match' && r.id === c.id) continue;
        assert.ok(closeToOther(typo, c.id), `${typo} (from ${name}) gave ${JSON.stringify(r)} with no closer country`);
      }
    }
  }
});

test('known cases', () => {
  assert.deepEqual(match('Niger'), { type: 'match', id: 'NER' });
  assert.deepEqual(match('Nigera'), { type: 'match', id: 'NGA' });
  assert.deepEqual(match('guinea bissau'), { type: 'match', id: 'GNB' });
  assert.deepEqual(match('Dominica'), { type: 'match', id: 'DMA' });
  assert.deepEqual(match('cote divoire'), { type: 'match', id: 'CIV' });
  assert.deepEqual(match('the gambia'), { type: 'match', id: 'GMB' });
  assert.deepEqual(match('St Lucia'), { type: 'match', id: 'LCA' });
  assert.deepEqual(match('sao tome & principe'), { type: 'match', id: 'STP' });
  assert.deepEqual(match('czech republic'), { type: 'match', id: 'CZE' });
  assert.deepEqual(match('Chechia'), { type: 'match', id: 'CZE' });
});

test('ambiguous and unknown', () => {
  for (const [text, want] of [['congo', ['COG', 'COD']], ['Korea', ['KOR', 'PRK']]]) {
    const r = match(text);
    assert.equal(r.type, 'ambiguous');
    assert.deepEqual([...r.ids].sort(), [...want].sort());
  }
  for (const t of ['atlantis', '', '   ']) assert.deepEqual(match(t), { type: 'unknown' });
  assert.deepEqual(match('Chaf'), { type: 'unknown' }); // 4 letters: no typos allowed
});

test('filterCountries', () => {
  const all = filterCountries('', countries);
  assert.equal(all.length, 198);
  assert.deepEqual(all.map((c) => c.name), [...all.map((c) => c.name)].sort((a, b) => a.localeCompare(b, 'en')));
  assert.equal(filterCountries('   ', countries).length, 198);
  assert.deepEqual(filterCountries('guinea', countries).map((c) => c.id).sort(), ['GIN', 'GNB', 'GNQ', 'PNG']);
  assert.deepEqual(filterCountries('ivory', countries).map((c) => c.name), ["Côte d'Ivoire"]);
  assert.deepEqual(filterCountries('cote', countries).map((c) => c.name), ["Côte d'Ivoire"]);
  assert.deepEqual(filterCountries('zzz', countries), []);
});

test('the logic does not depend on the real data', () => {
  const fake = [
    { id: 'AAA', name: 'Aldoria', altNames: ['Old Aldor'] },
    { id: 'BBB', name: 'Bexland' },
    { id: 'CCC', name: 'Bexlandia' },
    { id: 'DDD', name: 'The Dunes' },
  ];
  const table = { BBB: ['Bex'] };
  assert.deepEqual(matchCountry('old aldor', fake, table), { type: 'match', id: 'AAA' });
  assert.deepEqual(matchCountry('Bex', fake, table), { type: 'match', id: 'BBB' });
  assert.deepEqual(matchCountry('Bexland', fake, table), { type: 'match', id: 'BBB' });
  assert.deepEqual(matchCountry('Bexlandi', fake, table), { type: 'match', id: 'CCC' });
  assert.deepEqual(matchCountry('dunes', fake, table), { type: 'match', id: 'DDD' });
  assert.deepEqual(matchCountry('Aldora', fake, table), { type: 'match', id: 'AAA' });
  assert.deepEqual(filterCountries('bex', fake, table).map((c) => c.id), ['BBB', 'CCC']);
  assert.deepEqual(filterCountries('', fake, {}).map((c) => c.id), ['AAA', 'BBB', 'CCC', 'DDD']);
});

// --- M18: more alternative names ---
import { countries as allCountries } from './helpers/data.mjs';
test('M18 alt names are accepted for typed answers', () => {
  const cases = { UK: 'GBR', 'Great Britain': 'GBR', USA: 'USA', America: 'USA', UAE: 'ARE', DRC: 'COD', Zaire: 'COD', CAR: 'CAF', Burma: 'MMR', Swaziland: 'SWZ', 'Cape Verde': 'CPV', 'East Timor': 'TLS', Holland: 'NLD', 'Ivory Coast': 'CIV', 'Czech Republic': 'CZE', Macedonia: 'MKD', Vatican: 'VAT', 'Holy See': 'VAT', Persia: 'IRN', Ceylon: 'LKA', Siam: 'THA', 'St Kitts': 'KNA', Trinidad: 'TTO', PNG: 'PNG', 'Bosnia-Herzegovina': 'BIH' };
  for (const [text, id] of Object.entries(cases)) {
    const r = matchCountry(text, allCountries);
    assert.deepEqual([r.type, r.id], ['match', id], text);
  }
});

test('M18 alt names: no endonyms', () => {
  const all = Object.values(ALT_NAMES).flat().map((n) => n.toLowerCase());
  for (const bad of ['deutschland', 'nippon', 'nihon', 'espana', 'suomi', 'bharat']) assert.ok(!all.includes(bad), bad);
});
