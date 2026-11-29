import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, saveGame, clearGame, loadPrefs, savePrefs, loadStats, saveStats, clearStats, KEY, PREFS_KEY, STATS_KEY } from '../js/store.js';
import { emptyStats, recordGame } from '../js/stats.js';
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
  const prefs = { mode: 'name', level: 'hard', maxTries: 5, timer: false, count: 20, region: 'western-africa', showFlags: false, showNames: false, countdown: 0, flagHint: false, anyOrder: false };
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
  assert.deepEqual(loadPrefs(s), { mode: 'find', level: 'medium', maxTries: 3, timer: false, count: 10, region: null, showFlags: true, showNames: true, countdown: 0, flagHint: false, anyOrder: false });
});

test('prefs: a throwing storage never throws', () => {
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  assert.equal(savePrefs({ maxTries: 2 }, boom), false);
  assert.deepEqual(loadPrefs(boom), DEFAULT_SETTINGS);
  assert.deepEqual(loadPrefs(null), DEFAULT_SETTINGS);
});

test('prefs: flag modes and showFlags round-trip; a bad showFlags is on', () => {
  const s = fakeStorage();
  const prefs = { mode: 'flag-pick', level: 'hard', maxTries: 2, timer: true, count: null, region: 'europe', showFlags: false, showNames: false, countdown: 0, flagHint: false, anyOrder: false };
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

// --- review saves (kind / round) ---
test('a normal save has no kind or round fields, and loads as a game', () => {
  const s = fakeStorage();
  saveGame({ seed: 1, game }, s);
  const raw = JSON.parse(s.map.get(KEY));
  assert.equal('kind' in raw, false);
  assert.equal('round' in raw, false);
  const d = loadGame(s);
  assert.equal(d.kind, 'game');
  assert.equal(d.round, null);
});

test('an M9-shaped save (no kind, no round) is a normal game', () => {
  const s = fakeStorage();
  s.setItem(KEY, JSON.stringify({ v: 1, savedAt: '2026-11-01T00:00:00Z', seed: 42, settings: { mode: 'find' }, elapsedMs: 5, game }));
  const d = loadGame(s);
  assert.equal(d.kind, 'game');
  assert.equal(d.round, null);
  assert.deepEqual(d.game, game);
});

test('a review save round-trips kind and round', () => {
  const s = fakeStorage();
  saveGame({ seed: 7, settings: { maxTries: 2 }, elapsedMs: 9, game, kind: 'review', round: 2 }, s);
  assert.deepEqual(JSON.parse(s.map.get(KEY)).kind, 'review');
  const d = loadGame(s);
  assert.equal(d.kind, 'review');
  assert.equal(d.round, 2);
  assert.deepEqual(d.game, game);
});

test('saving a review without a valid round saves round 1', () => {
  for (const round of [undefined, 0, -1, 1.5, '2', null]) {
    const s = fakeStorage();
    saveGame({ game, kind: 'review', round }, s);
    assert.equal(loadGame(s).round, 1, String(round));
  }
});

test('a bad kind or round loads as a normal game', () => {
  const bad = [
    { kind: 'bogus' }, { kind: 5 }, { kind: null }, { kind: ['review'], round: 1 },
    { kind: 'review' },                       // a review needs its round
    { kind: 'review', round: 0 }, { kind: 'review', round: -2 }, { kind: 'review', round: 1.5 }, { kind: 'review', round: '2' },
    { kind: 'game', round: 3 },               // rounds belong to reviews only
    { round: 4 },
  ];
  for (const extra of bad) {
    const s = fakeStorage();
    s.setItem(KEY, JSON.stringify({ v: 1, settings: {}, elapsedMs: 0, game, ...extra }));
    const d = loadGame(s);
    assert.equal(d.kind, 'game', JSON.stringify(extra));
    assert.equal(d.round, null, JSON.stringify(extra));
    assert.deepEqual(d.game, game);
  }
});

test('stats: missing → empty; round-trip; clear; its own key (the game and prefs keys are untouched)', () => {
  const s = fakeStorage();
  assert.deepEqual(loadStats(s), emptyStats());
  saveGame({ game }, s);
  savePrefs(DEFAULT_SETTINGS, s);
  const { stats } = recordGame(emptyStats(), { mode: 'find', level: 'medium', region: null, count: null, maxTries: 3, poolSize: 198, kind: 'game',
    endedEarly: false, found: 1, total: 1, firstTry: 1, missed: 0, timeMs: null, line: 'x', date: '2026-11-28T18:15:00Z', results: [{ id: 'FRA', outcome: 'found', tries: 1 }] });
  assert.equal(saveStats(stats, s), true);
  assert.equal(STATS_KEY, 'geogame.v1.stats');
  assert.deepEqual(loadStats(s), stats);
  clearStats(s);
  assert.equal(s.map.has(STATS_KEY), false);
  assert.ok(loadGame(s) && s.map.has(PREFS_KEY));
});

test('stats: bad JSON, a wrong version or a bad shape → fresh, and the key is dropped', () => {
  for (const raw of ['{nope', JSON.stringify({ v: 2, bests: {}, history: [], countries: {} }), JSON.stringify({ v: 1, bests: [], history: [], countries: {} }), '5']) {
    const s = fakeStorage();
    s.setItem(STATS_KEY, raw);
    assert.deepEqual(loadStats(s), emptyStats());
    assert.equal(s.map.has(STATS_KEY), false);
  }
});

test('stats: storage that throws never throws', () => {
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  assert.deepEqual(loadStats(boom), emptyStats());
  assert.equal(saveStats(emptyStats(), boom), false);
  clearStats(boom);
  assert.deepEqual(loadStats(null), emptyStats());
});

test('a practice save has kind practice and no round; practice is saved without one', () => {
  const s = fakeStorage();
  saveGame({ seed: 1, settings: {}, game, kind: 'practice', round: 3 }, s);
  assert.equal(JSON.parse(s.map.get(KEY)).kind, 'practice');
  assert.equal('round' in JSON.parse(s.map.get(KEY)), false);
  const d = loadGame(s);
  assert.equal(d.kind, 'practice');
  assert.equal(d.round, null);
  s.setItem(KEY, JSON.stringify({ v: 1, settings: {}, elapsedMs: 0, game, kind: 'practice', round: 2 }));
  assert.deepEqual([loadGame(s).kind, loadGame(s).round], ['practice', null]);
});

// --- applyImport ---
import { applyImport } from '../js/store.js';

test('applyImport writes the parts it is given and leaves the others alone', () => {
  const s = fakeStorage();
  savePrefs({ ...DEFAULT_SETTINGS, mode: 'name' }, s);
  const stats = emptyStats();
  assert.equal(applyImport({ stats, game: loadGameFixture() }, s), true);
  assert.deepEqual(loadStats(s), stats);
  assert.equal(loadGame(s).seed, 7);
  assert.equal(loadPrefs(s).mode, 'name'); // not given → untouched
  assert.equal(applyImport({ settings: { ...DEFAULT_SETTINGS, mode: 'flag-pick', maxTries: 99 } }, s), true);
  assert.equal(loadPrefs(s).mode, 'flag-pick');
  assert.equal(loadPrefs(s).maxTries, 3); // normalised on the way in
});
function loadGameFixture() { return { v: 1, savedAt: '2026-11-28T18:00:00Z', seed: 7, settings: {}, elapsedMs: 0, game, kind: 'game', round: null }; }

test('applyImport is all or nothing: a refused write restores every key and reports false', () => {
  const s = fakeStorage();
  saveGame({ seed: 1, game }, s);
  savePrefs(DEFAULT_SETTINGS, s);
  const before = [...s.map.entries()];
  const set = s.setItem;
  s.setItem = (k, v) => { if (k === KEY) throw new Error('quota'); set(k, v); }; // the game write fails, after stats and prefs were written
  const { stats } = recordGame(emptyStats(), { mode: 'find', level: 'medium', region: null, count: null, maxTries: 3, poolSize: 198, kind: 'game', endedEarly: false,
    found: 1, total: 1, firstTry: 1, missed: 0, timeMs: null, line: 'x', date: '2026-11-28T18:15:00Z', results: [] });
  assert.equal(applyImport({ stats, settings: { ...DEFAULT_SETTINGS, mode: 'name' }, game: loadGameFixture() }, s), false);
  s.setItem = set;
  assert.deepEqual([...s.map.entries()].sort(), before.sort());
  assert.equal(s.map.has(STATS_KEY), false); // the stats written before the failure are gone again
});

test('applyImport never throws: no storage, or storage that throws on read', () => {
  assert.equal(applyImport({ stats: emptyStats() }, null), false);
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  assert.equal(applyImport({ stats: emptyStats() }, boom), false);
});

// --- countdownMs (timed rounds) ---
const timed = (extra = {}) => ({ v: 1, settings: { countdown: 20 }, elapsedMs: 0, game, ...extra });
const loadRaw = (obj) => { const s = fakeStorage(); s.setItem(KEY, JSON.stringify(obj)); return loadGame(s); };

test('countdownMs: saved when given, loaded within 0..total, else null; an old save has none', () => {
  const s = fakeStorage();
  saveGame({ settings: { countdown: 20 }, game, countdownMs: 12345.6 }, s);
  assert.equal(JSON.parse(s.map.get(KEY)).countdownMs, 12346);
  assert.equal(loadGame(s).countdownMs, 12346);
  saveGame({ settings: {}, game }, s);
  assert.equal('countdownMs' in JSON.parse(s.map.get(KEY)), false);
  assert.equal(loadGame(s).countdownMs, null);
  assert.equal(loadRaw(timed({ countdownMs: 0 })).countdownMs, 0);
  assert.equal(loadRaw(timed({ countdownMs: 20000 })).countdownMs, 20000);
});

test('countdownMs: a bad value, or one outside the game\'s own countdown, loads as null (a full countdown)', () => {
  for (const bad of [-1, 20001, NaN, '5000', null, [], {}, Infinity, true]) assert.equal(loadRaw(timed({ countdownMs: bad })).countdownMs, null, String(bad));
  assert.equal(loadRaw({ v: 1, settings: { countdown: 0 }, game, countdownMs: 5000 }).countdownMs, null);   // not a timed game
  assert.equal(loadRaw({ v: 1, settings: {}, game, countdownMs: 5000 }).countdownMs, null);
  assert.equal(loadRaw({ v: 1, settings: { countdown: 7 }, game, countdownMs: 5000 }).countdownMs, null);   // 7 is not an option: Off
});

// --- M17: map prefs ---
import { loadMapPrefs, saveMapPrefs, readExportParts } from '../js/store.js';
import { buildExport, parseImport } from '../js/transfer.js';
test('map prefs round trip in the prefs record, and each save keeps the other half', () => {
  const st = fakeStorage();
  assert.deepEqual(loadMapPrefs(st), { projection: 'winkel-tripel', centre: null });
  assert.ok(saveMapPrefs({ projection: 'mercator', centre: 'pacific' }, st));
  assert.deepEqual(loadMapPrefs(st), { projection: 'mercator', centre: 'pacific' });
  savePrefs({ mode: 'name', maxTries: 2 }, st);
  assert.deepEqual(loadMapPrefs(st), { projection: 'mercator', centre: 'pacific' });
  assert.equal(loadPrefs(st).mode, 'name');
  saveMapPrefs({ projection: 'winkel-tripel', centre: null }, st);
  assert.equal(loadPrefs(st).mode, 'name');
  assert.equal(loadPrefs(st).maxTries, 2);
});

test('bad stored map prefs fall back; a game save never holds them', () => {
  const st = fakeStorage();
  st.setItem(PREFS_KEY, JSON.stringify({ v: 1, settings: {}, map: { projection: 'nope', centre: 12 } }));
  assert.deepEqual(loadMapPrefs(st), { projection: 'winkel-tripel', centre: null });
  st.setItem(PREFS_KEY, JSON.stringify({ v: 1, settings: {} })); // a record from before M17
  assert.deepEqual(loadMapPrefs(st), { projection: 'winkel-tripel', centre: null });
});

test('map prefs are exported and imported with the prefs, and a file without them leaves them alone', () => {
  const st = fakeStorage();
  saveMapPrefs({ projection: 'mercator', centre: 'pacific' }, st);
  const parts = readExportParts(st);
  assert.deepEqual(parts.map, { projection: 'mercator', centre: 'pacific' });
  const file = buildExport(parts, 'everything', new Date());
  assert.deepEqual(file.prefs.map, { projection: 'mercator', centre: 'pacific' });
  const parsed = parseImport(JSON.stringify(file), { canRestore: () => true });
  assert.deepEqual(parsed.parts.prefs.map, { projection: 'mercator', centre: 'pacific' });
  const other = fakeStorage();
  assert.ok(applyImport({ settings: parsed.parts.prefs.settings, map: parsed.parts.prefs.map }, other));
  assert.deepEqual(loadMapPrefs(other), { projection: 'mercator', centre: 'pacific' });
  saveMapPrefs({ projection: 'winkel-tripel', centre: 'pacific' }, other);
  assert.ok(applyImport({ settings: { mode: 'name' } }, other)); // an old file: no map
  assert.deepEqual(loadMapPrefs(other), { projection: 'winkel-tripel', centre: 'pacific' });
});
