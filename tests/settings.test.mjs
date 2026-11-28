import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, normaliseSettings, describeSettings } from '../js/settings.js';

test('empty, null and non-object input give the defaults', () => {
  for (const raw of [{}, null, undefined, 'x', 5, [], [1, 2]]) assert.deepEqual(normaliseSettings(raw), DEFAULT_SETTINGS);
});

test('each valid value is kept', () => {
  for (const maxTries of [1, 2, 3, 4, 5]) assert.equal(normaliseSettings({ maxTries }).maxTries, maxTries);
  for (const timer of [true, false]) assert.equal(normaliseSettings({ timer }).timer, timer);
  for (const count of [null, 50, 20, 10]) assert.equal(normaliseSettings({ count }).count, count);
});

test('invalid values fall back to the default for that key only', () => {
  for (const maxTries of [0, 6, 2.5, '3', null, NaN]) assert.equal(normaliseSettings({ maxTries, timer: false }).maxTries, 3);
  assert.equal(normaliseSettings({ maxTries: 6, timer: false }).timer, false);
  assert.equal(normaliseSettings({ timer: 'no' }).timer, true);
  assert.equal(normaliseSettings({ timer: 0 }).timer, true);
  assert.equal(normaliseSettings({ count: 15 }).count, null);
  assert.equal(normaliseSettings({ count: '20' }).count, null);
});

test('unknown keys are dropped; input is not mutated', () => {
  const raw = { maxTries: 4, extra: 1 };
  assert.deepEqual(normaliseSettings(raw), { maxTries: 4, timer: true, count: null, region: null });
  assert.deepEqual(raw, { maxTries: 4, extra: 1 });
});

test('describeSettings', () => {
  assert.equal(describeSettings(DEFAULT_SETTINGS, 198, 198), 'All 198 countries · 3 tries · timer on');
  assert.equal(describeSettings({ maxTries: 1, timer: false, count: 20 }, 198, 198), '20 countries · 1 try · timer off');
  assert.equal(describeSettings({ maxTries: 5, timer: true, count: 10 }, 198, 198), '10 countries · 5 tries · timer on');
  assert.equal(describeSettings({}, 198, 198), 'All 198 countries · 3 tries · timer on');
});

test('region: valid ids kept; anything else becomes null', () => {
  for (const region of ['europe', 'western-africa', 'caribbean']) assert.equal(normaliseSettings({ region }).region, region);
  for (const region of ['atlantis', 42, '', undefined, null, {}, ['europe']]) assert.equal(normaliseSettings({ region }).region, null);
  assert.equal(normaliseSettings({ maxTries: 2, timer: false, count: 10 }).region, null); // an old settings object
  assert.equal(DEFAULT_SETTINGS.region, null);
});

test('describeSettings with a region', () => {
  const s = (region, count = null) => ({ ...DEFAULT_SETTINGS, region, count });
  assert.equal(describeSettings(s('western-africa'), 16, 198), 'Western Africa: all 16 countries · 3 tries · timer on');
  assert.equal(describeSettings(s('western-africa', 10), 16, 198), 'Western Africa: 10 of 16 countries · 3 tries · timer on');
  assert.equal(describeSettings(s('micronesia-polynesia', 50), 8, 198), 'Micronesia & Polynesia: all 8 countries · 3 tries · timer on');
  assert.equal(describeSettings(s('europe', 20), 49, 198), 'Europe: 20 of 49 countries · 3 tries · timer on');
  assert.equal(describeSettings(s('caribbean', 10), 13, 198), 'Caribbean: 10 of 13 countries · 3 tries · timer on');
});

test('describeSettings: World cases are unchanged; a bad region reads as World', () => {
  assert.equal(describeSettings(DEFAULT_SETTINGS, 198, 198), 'All 198 countries · 3 tries · timer on');
  assert.equal(describeSettings({ ...DEFAULT_SETTINGS, count: 20 }, 198, 198), '20 countries · 3 tries · timer on');
  assert.equal(describeSettings({ region: 'atlantis' }, 198, 198), 'All 198 countries · 3 tries · timer on');
});
