import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, saveGame, clearGame, loadPrefs, savePrefs, KEY, PREFS_KEY } from '../js/store.js';
import { DEFAULT_SETTINGS } from '../js/settings.js';

function fakeStorage() {
  const m = new Map();
  return {
    map: m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

const game = { order: ['FRA', 'PER'], index: 1, misses: 0, phase: 'asking', log: [['FRA', 'found', 1]] };

test('round-trip, including settings', () => {
  const s = fakeStorage();
  assert.equal(saveGame({ seed: 42, settings: { maxTries: 5 }, elapsedMs: 1234, game }, s), true);
  const d = loadGame(s);
  assert.equal(d.v, 1);
  assert.equal(d.seed, 42);
  assert.deepEqual(d.settings, { maxTries: 5 });
  assert.equal(d.elapsedMs, 1234);
  assert.deepEqual(d.game, game);
  assert.ok(!Number.isNaN(Date.parse(d.savedAt)));
  clearGame(s);
  assert.equal(loadGame(s), null);
});

test('a default save has settings: {}', () => {
  const s = fakeStorage();
  saveGame({ game }, s);
  assert.deepEqual(JSON.parse(s.map.get(KEY)).settings, {});
});

test('missing key → null', () => {
  assert.equal(loadGame(fakeStorage()), null);
});

test('missing or non-object settings → {}', () => {
  for (const settings of [undefined, null, 5, 'x', [1]]) {
    const s = fakeStorage();
    s.setItem(KEY, JSON.stringify({ v: 1, game, settings }));
    assert.deepEqual(loadGame(s).settings, {});
  }
});

test('bad JSON → null and key removed', () => {
  const s = fakeStorage();
  s.setItem(KEY, '{not json');
  assert.equal(loadGame(s), null);
  assert.equal(s.map.has(KEY), false);
});

test('wrong version → null and key removed', () => {
  const s = fakeStorage();
  s.setItem(KEY, JSON.stringify({ v: 2, game }));
  assert.equal(loadGame(s), null);
  assert.equal(s.map.has(KEY), false);
});

test('throwing storage never throws', () => {
  const boom = () => { throw new Error('quota'); };
  const s = { getItem: boom, setItem: boom, removeItem: boom };
  assert.equal(saveGame({ game }, s), false);
  assert.equal(loadGame(s), null);
  assert.doesNotThrow(() => clearGame(s));
  assert.equal(loadGame(), null); // no localStorage in Node
});

// --- prefs ---
test('prefs: round-trip', () => {
  const s = fakeStorage();
  const prefs = { mode: 'name', level: 'hard', maxTries: 5, timer: false, count: 20, region: 'western-africa', showFlags: false };
  assert.equal(savePrefs(prefs, s), true);
  assert.deepEqual(loadPrefs(s), prefs);
  assert.deepEqual(JSON.parse(s.map.get(PREFS_KEY)), { v: 1, settings: prefs });
});

test('prefs: nothing saved → defaults', () => {
  assert.deepEqual(loadPrefs(fakeStorage()), DEFAULT_SETTINGS);
});

test('prefs: bad JSON → defaults and the key is removed', () => {
  const s = fakeStorage();
  s.setItem(PREFS_KEY, '{nope');
  assert.deepEqual(loadPrefs(s), DEFAULT_SETTINGS);
  assert.equal(s.map.has(PREFS_KEY), false);
});

test('prefs: wrong version or shape → defaults and the key is removed', () => {
  for (const bad of [{ v: 2, settings: { maxTries: 5 } }, [], 'x', null]) {
    const s = fakeStorage();
    s.setItem(PREFS_KEY, JSON.stringify(bad));
    assert.deepEqual(loadPrefs(s), DEFAULT_SETTINGS);
    assert.equal(s.map.has(PREFS_KEY), false);
  }
});

test('prefs: a partly bad stored object defaults only the bad key', () => {
  const s = fakeStorage();
  s.setItem(PREFS_KEY, JSON.stringify({ v: 1, settings: { maxTries: 9, timer: false, count: 10, extra: 1 } }));
  assert.deepEqual(loadPrefs(s), { mode: 'find', level: 'medium', maxTries: 3, timer: false, count: 10, region: null, showFlags: true });
});

test('prefs: an M5 object (no region) loads as World; a bad region falls back to World', () => {
  const s = fakeStorage();
  s.setItem(PREFS_KEY, JSON.stringify({ v: 1, settings: { maxTries: 4, timer: true, count: 50 } }));
  assert.deepEqual(loadPrefs(s), { mode: 'find', level: 'medium', maxTries: 4, timer: true, count: 50, region: null, showFlags: true });
  s.setItem(PREFS_KEY, JSON.stringify({ v: 1, settings: { region: 'atlantis' } }));
  assert.equal(loadPrefs(s).region, null);
});

test('prefs: a throwing storage never throws', () => {
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  assert.equal(savePrefs({ maxTries: 2 }, boom), false);
  assert.deepEqual(loadPrefs(boom), DEFAULT_SETTINGS);
  assert.deepEqual(loadPrefs(null), DEFAULT_SETTINGS);
});

test('prefs: an M6 object (no mode) loads as Find; a bad mode or level falls back to the defaults', () => {
  const s = fakeStorage();
  s.setItem(PREFS_KEY, JSON.stringify({ v: 1, settings: { maxTries: 2, timer: false, count: 10, region: 'europe' } }));
  assert.deepEqual(loadPrefs(s), { mode: 'find', level: 'medium', maxTries: 2, timer: false, count: 10, region: 'europe', showFlags: true });
  s.setItem(PREFS_KEY, JSON.stringify({ v: 1, settings: { mode: 'flags', level: 'expert' } }));
  assert.deepEqual(loadPrefs(s), DEFAULT_SETTINGS);
});

test('prefs: flag modes and showFlags round-trip; a bad showFlags is on', () => {
  const s = fakeStorage();
  const prefs = { mode: 'flag-pick', level: 'hard', maxTries: 2, timer: true, count: null, region: 'europe', showFlags: false };
  savePrefs(prefs, s);
  assert.deepEqual(loadPrefs(s), prefs);
  s.setItem(PREFS_KEY, JSON.stringify({ v: 1, settings: { mode: 'flag-name', showFlags: 'off' } }));
  assert.equal(loadPrefs(s).mode, 'flag-name');
  assert.equal(loadPrefs(s).showFlags, true);
});

test('prefs and the game save do not overwrite each other', () => {
  const s = fakeStorage();
  saveGame({ seed: 1, settings: { maxTries: 2 }, elapsedMs: 5, game }, s);
  savePrefs({ maxTries: 5, timer: true, count: 50 }, s);
  assert.deepEqual(loadGame(s).settings, { maxTries: 2 });
  assert.equal(loadPrefs(s).maxTries, 5);
  clearGame(s);
  assert.equal(loadPrefs(s).count, 50);
  assert.equal(loadGame(s), null);
});
