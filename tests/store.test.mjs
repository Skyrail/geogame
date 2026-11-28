import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, saveGame, clearGame, KEY } from '../js/store.js';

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
