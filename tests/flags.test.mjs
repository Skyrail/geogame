import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flagUrl, SIMILAR_FLAGS, SIMILAR_GROUPS, buildSimilarTable, similarFlags } from '../js/flags.js';
import { countries } from './helpers/data.mjs';

const ids = new Set(countries.map((c) => c.id));

test('flagUrl uses the lower-case iso2, resolved next to js/ (module-relative)', () => {
  const flagsDir = new URL('../flags/', import.meta.url).href;
  assert.equal(flagUrl({ iso2: 'ML' }), `${flagsDir}ml.svg`);
  assert.equal(flagUrl(countries.find((c) => c.id === 'KOS')), `${flagsDir}xk.svg`);
});

test('every key and every listed id in SIMILAR_FLAGS is a country id', () => {
  for (const [key, list] of Object.entries(SIMILAR_FLAGS)) {
    assert.ok(ids.has(key), `key ${key}`);
    for (const id of list) assert.ok(ids.has(id), `${key} lists ${id}`);
  }
  for (const group of SIMILAR_GROUPS) for (const id of group) assert.ok(ids.has(id), id);
});

test('no id lists itself and no list has duplicates', () => {
  for (const [key, list] of Object.entries(SIMILAR_FLAGS)) {
    assert.ok(!list.includes(key), `${key} lists itself`);
    assert.equal(new Set(list).size, list.length, `${key} has duplicates`);
    assert.ok(list.length > 0, `${key} is empty`);
  }
});

test('look-alikes are mutual', () => {
  for (const [key, list] of Object.entries(SIMILAR_FLAGS)) {
    for (const id of list) assert.ok(SIMILAR_FLAGS[id].includes(key), `${id} should list ${key}`);
  }
});

test('the starter pairs from the brief are present', () => {
  assert.deepEqual(similarFlags('ROU', 5).sort(), ['AND', 'TCD']);
  for (const [a, b] of [['IDN', 'MCO'], ['AUS', 'NZL'], ['NOR', 'SWE'], ['MLI', 'GIN'], ['BOL', 'GHA'], ['SVK', 'RUS'], ['AUT', 'LVA']]) {
    assert.ok(similarFlags(a, 10).includes(b), `${a} → ${b}`);
  }
});

test('similarFlags respects n and keeps table order', () => {
  const table = { A: ['B', 'C', 'D', 'E'] };
  assert.deepEqual(similarFlags('A', 2, table), ['B', 'C']);
  assert.deepEqual(similarFlags('A', 4, table), ['B', 'C', 'D', 'E']);
  assert.deepEqual(similarFlags('A', 99, table), ['B', 'C', 'D', 'E']);
  assert.deepEqual(similarFlags('A', 0, table), []);
});

test('similarFlags: unknown id → empty; never includes the id; ignores duplicates in a hand-made table', () => {
  assert.deepEqual(similarFlags('ZZZ', 3, { A: ['B'] }), []);
  assert.deepEqual(similarFlags('A', 5, { A: ['A', 'B', 'B', 'C'] }), ['B', 'C']);
});

test('the table argument is used instead of the real data', () => {
  assert.deepEqual(similarFlags('ROU', 3, { ROU: ['XXX'] }), ['XXX']);
  assert.deepEqual(similarFlags('ROU', 3, {}), []);
});

test('buildSimilarTable merges groups that share a member', () => {
  const t = buildSimilarTable([['A', 'B'], ['B', 'C']]);
  assert.deepEqual(t, { A: ['B'], B: ['A', 'C'], C: ['B'] });
  assert.deepEqual(similarFlags('RUS', 9).sort(), ['LUX', 'NLD', 'SVK', 'SVN']);
});
