import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchCountry, filterCountries } from '../js/names.js';
import { capitalName, capitalAnswers, capitalEntries, isCapitalAnswer, CAPITAL_ALT_NAMES } from '../js/capitals.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const { countries } = read('../data/countries.json');
const { capitals } = read('../data/capitals.json');
const entries = capitalEntries(capitals, countries);
const match = (text) => matchCountry(text, entries, CAPITAL_ALT_NAMES);

test('names and accepted answers', () => {
  assert.equal(capitalName(capitals, 'PER'), 'Lima');
  assert.deepEqual(capitalAnswers(capitals, 'ZAF'), ['Pretoria', 'Cape Town', 'Bloemfontein']);
  assert.deepEqual(capitalAnswers(capitals, 'XXX'), []);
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

test('Jerusalem is correct for Israel and for Palestine', () => {
  const r = match('Jerusalem');
  assert.equal(r.type, 'ambiguous');
  assert.ok(isCapitalAnswer(r, 'ISR') && isCapitalAnswer(r, 'PSX'));
  assert.ok(!isCapitalAnswer(r, 'JOR'));
});

test('isCapitalAnswer: matches, misses and unknowns', () => {
  assert.ok(isCapitalAnswer(match('Lima'), 'PER'));
  assert.ok(!isCapitalAnswer(match('Lima'), 'CHL'));
  assert.ok(!isCapitalAnswer(match('zzzzzz'), 'PER'));
});

test('Medium filter works on capital names', () => {
  assert.deepEqual(filterCountries('pret', entries, CAPITAL_ALT_NAMES).map((e) => e.id), ['ZAF']);
});
