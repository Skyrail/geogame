import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOPICS, topicOf, topicById, topicModes, modeInfo, MODE_OPTIONS, MODE_LABELS } from '../js/settings.js';

test('every mode is in exactly one topic, and every topic mode is a real mode', () => {
  for (const mode of MODE_OPTIONS) assert.equal(TOPICS.filter((t) => t.modes.some((m) => m.mode === mode)).length, 1, mode);
  const all = TOPICS.flatMap((t) => t.modes.map((m) => m.mode));
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([...all].sort(), [...MODE_OPTIONS].sort());
});

test('the three topics and their modes, as decided', () => {
  assert.deepEqual(TOPICS.map((t) => t.id), ['countries', 'flags', 'capitals']);
  assert.deepEqual(topicModes('countries'), ['find', 'name']);
  assert.deepEqual(topicModes('flags'), ['flag-name', 'flag-pick', 'flag-match']);
  assert.deepEqual(topicModes('capitals'), ['capital-find', 'capital-name']);
});

test('topicOf finds a mode\'s topic; an unknown mode is Countries', () => {
  assert.equal(topicOf('flag-match').id, 'flags');
  assert.equal(topicOf('capital-name').id, 'capitals');
  assert.equal(topicOf('find').id, 'countries');
  assert.equal(topicOf('nope').id, 'countries');
  assert.equal(topicById('nope').id, 'countries');
});

test('short labels are short and described, and the full names are untouched', () => {
  for (const t of TOPICS) for (const m of t.modes) {
    assert.ok(m.short.length <= 20 && m.blurb.length > 10, m.mode);
    assert.equal(modeInfo(m.mode).short, m.short);
  }
  assert.equal(modeInfo('flag-match').short, 'Match them');
  assert.equal(MODE_LABELS['flag-match'], 'Match the flags');
  assert.equal(MODE_LABELS['capital-find'], 'Find the capital');
});
