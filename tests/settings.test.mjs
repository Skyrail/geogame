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
  assert.deepEqual(normaliseSettings(raw), { maxTries: 4, timer: true, count: null });
  assert.deepEqual(raw, { maxTries: 4, extra: 1 });
});

test('describeSettings', () => {
  assert.equal(describeSettings(DEFAULT_SETTINGS, 198), 'All 198 countries · 3 tries · timer on');
  assert.equal(describeSettings({ maxTries: 1, timer: false, count: 20 }, 198), '20 countries · 1 try · timer off');
  assert.equal(describeSettings({ maxTries: 5, timer: true, count: 10 }, 198), '10 countries · 5 tries · timer on');
  assert.equal(describeSettings({}, 198), 'All 198 countries · 3 tries · timer on');
});
