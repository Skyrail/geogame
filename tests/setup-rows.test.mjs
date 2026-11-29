import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dockRows, clockSummary, helpSummary, rowValue, regionPreviewLabel, topicTileLine, savedStripText } from '../js/setup-rows.js';
import { settingsRows } from '../js/ui/game-panel.js';
import { TOPICS, MODE_OPTIONS, DEFAULT_SETTINGS } from '../js/settings.js';

test('dockRows: today\'s rules decide which rows each mode has', () => {
  for (const mode of MODE_OPTIONS) {
    const rows = dockRows(mode);
    assert.deepEqual(rows.slice(0, 3), ['region', 'count', 'maxTries'], mode);
    assert.equal(rows.includes('level'), ['name', 'flag-pick', 'capital-name'].includes(mode), mode);
    assert.ok(rows.includes('clock') && rows.includes('help'), mode);
  }
  assert.deepEqual(dockRows('find'), ['region', 'count', 'maxTries', 'clock', 'help']);
  assert.deepEqual(dockRows('name'), ['region', 'count', 'maxTries', 'level', 'order', 'clock', 'help']);
});

test('clockSummary: Off, Stopwatch, "20 s each" or both; Match the flags has no countdown', () => {
  assert.equal(clockSummary({ mode: 'find', timer: false, countdown: 0 }), 'Off');
  assert.equal(clockSummary({ mode: 'find', timer: true, countdown: 0 }), 'Stopwatch');
  assert.equal(clockSummary({ mode: 'find', timer: false, countdown: 20 }), '20 s each');
  assert.equal(clockSummary({ mode: 'find', timer: true, countdown: 20 }), 'Stopwatch · 20 s each');
  assert.equal(clockSummary({ mode: 'flag-match', timer: true, countdown: 20 }), 'Stopwatch');
  assert.equal(clockSummary({ mode: 'flag-match', timer: false, countdown: 20 }), 'Off');
});

test('helpSummary lists what is on and applies only the helps the mode has', () => {
  const all = { showFlags: true, showNames: true, flagHint: true };
  assert.equal(helpSummary({ mode: 'find', ...all }), 'Flags · Flag hint');
  assert.equal(helpSummary({ mode: 'name', ...all }), 'Flags');
  assert.equal(helpSummary({ mode: 'flag-pick', ...all }), 'Names');
  assert.equal(helpSummary({ mode: 'capital-find', ...all }), 'Flags · Names');
  assert.equal(helpSummary({ mode: 'find', showFlags: false, showNames: true, flagHint: false }), 'Off');
});

test('rowValue reads the settings', () => {
  const s = { ...DEFAULT_SETTINGS, region: 'europe', count: 20, maxTries: 4, level: 'hard' };
  const ctx = { counts: new Map([['europe', 49]]), total: 198 };
  assert.equal(rowValue('region', s, ctx), 'Europe');
  assert.equal(rowValue('count', s, ctx), '20');
  assert.equal(rowValue('count', { ...s, count: null }, ctx), 'All 49');
  assert.equal(rowValue('count', { ...s, region: null, count: null }, ctx), 'All 198');
  assert.equal(rowValue('maxTries', s, ctx), '4');
  assert.equal(rowValue('level', s, ctx), 'Hard');
});

test('the region label, the topic tile line and the saved strip', () => {
  assert.equal(regionPreviewLabel('europe', 49), 'Europe · 49 countries');
  assert.equal(regionPreviewLabel(null, 198), 'World · 198 countries');
  assert.equal(regionPreviewLabel('caribbean', 1), 'Caribbean · 1 country');
  const flags = TOPICS.find((t) => t.id === 'flags');
  assert.equal(topicTileLine(flags, () => null), '3 ways to play · Not played yet');
  const bests = { 'flag-name': { found: 10, total: 20, firstTry: 5, timeMs: null }, 'flag-pick': { found: 15, total: 20, firstTry: 5, timeMs: null } };
  assert.equal(topicTileLine(flags, (m) => bests[m] ?? null), '3 ways to play · Best 15 / 20');
  assert.equal(savedStripText({ mode: 'flag-match', region: 'europe', found: 3, missed: 1, total: 10 }), 'Saved game: Flags · Match them · Europe — 4 of 10');
  assert.equal(savedStripText({ mode: 'find', kind: 'review', region: null, found: 0, missed: 0, total: 2 }), 'Saved game: Countries · Find it · World, review — 0 of 2');
});

// --- M21
test('the Order row is Name the country\'s only, and reads Game picks / You pick', () => {
  for (const mode of ['find', 'flag-name', 'flag-pick', 'flag-match', 'capital-name', 'capital-find']) assert.ok(!dockRows(mode).includes('order'), mode);
  assert.ok(dockRows('name').includes('order'));
  assert.equal(rowValue('order', { anyOrder: false }), 'Game picks');
  assert.equal(rowValue('order', { anyOrder: true }), 'You pick');
});

test('the Clock row has no per-country time in an any-order game', () => {
  assert.equal(clockSummary({ mode: 'name', timer: true, countdown: 20 }), 'Stopwatch · 20 s each');
  assert.equal(clockSummary({ mode: 'name', timer: true, countdown: 20, anyOrder: true }), 'Stopwatch');
  assert.equal(settingsRows('name', true).countdown, false);
  assert.equal(settingsRows('name').countdown, true);
});
