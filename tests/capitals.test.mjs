import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchCountry, filterCountries } from '../js/names.js';
import { capitalName, capitalLonLat, capitalEntries, CAPITAL_ALT_NAMES } from '../js/capitals.js';
import { countries, capitals } from './helpers/data.mjs';

const entries = capitalEntries(capitals, countries);
const match = (text) => matchCountry(text, entries, CAPITAL_ALT_NAMES);

test('names and positions, null for an unknown id', () => {
  assert.equal(capitalName(capitals, 'PER'), 'Lima');
  assert.equal(capitalLonLat(capitals, 'PER').length, 2);
  assert.equal(capitalName(capitals, 'XXX'), null);
  assert.equal(capitalLonLat(capitals, 'XXX'), null);
});

test('one entry per country, named for its primary capital', () => {
  assert.equal(entries.length, 198);
  assert.equal(entries.find((e) => e.id === 'KEN').name, 'Nairobi');
});

test('typing a capital finds its country, forgiving case, accents and typos', () => {
  assert.deepEqual(match('nairobi'), { type: 'match', id: 'KEN' });
  assert.deepEqual(match('Bogota'), { type: 'match', id: 'COL' });
  assert.deepEqual(match('Brasilia'), { type: 'match', id: 'BRA' });
  assert.deepEqual(match('Nairbi'), { type: 'match', id: 'KEN' });
});

test('either name form is accepted', () => {
  assert.deepEqual(match('Kuwait'), { type: 'match', id: 'KWT' });
  assert.deepEqual(match('Kuwait City'), { type: 'match', id: 'KWT' });
  assert.deepEqual(match('Luxembourg City'), { type: 'match', id: 'LUX' });
  assert.deepEqual(match('Cape Town'), { type: 'match', id: 'ZAF' });
  assert.deepEqual(match('Tel Aviv'), { type: 'match', id: 'ISR' });
});

test('Jerusalem names both Israel and Palestine; nonsense is unknown', () => {
  assert.deepEqual(new Set(match('Jerusalem').ids), new Set(['ISR', 'PSX']));
  assert.deepEqual(match('zzzzzz'), { type: 'unknown' });
});

test('Medium filter works on capital names', () => {
  assert.deepEqual(filterCountries('pret', entries, CAPITAL_ALT_NAMES).map((e) => e.id), ['ZAF']);
});
