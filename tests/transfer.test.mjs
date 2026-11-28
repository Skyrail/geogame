import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundTrip } from './helpers/util.mjs';
import { readFileSync } from 'node:fs';
import {
  buildExport, parseImport, mergeStats, describeImport, describeGame, exportFileName, MAX_IMPORT_BYTES,
  MSG_NOT_JSON, MSG_NOT_OURS, MSG_VERSION, MSG_TOO_BIG, MSG_NOTHING,
} from '../js/transfer.js';
import { emptyStats, recordGame, parseStats } from '../js/stats.js';
import { DEFAULT_SETTINGS } from '../js/settings.js';

const NOW = new Date(2026, 10, 28, 18, 15); // local 28 Nov 2026
const save = (extra = {}) => ({
  v: 1, savedAt: '2026-11-28T18:00:00Z', seed: 42, settings: { mode: 'name', level: 'medium', maxTries: 3, timer: false, count: null, region: 'europe' },
  elapsedMs: 5000, kind: 'game', round: null, countdownMs: null,
  game: { order: ['FRA', 'DEU', 'ITA'], index: 1, misses: 0, phase: 'asking', log: [['FRA', 'found', 1]], tried: [] }, ...extra,
});
const g = { mode: 'find', level: 'medium', region: null, count: null, maxTries: 3, poolSize: 198, kind: 'game', endedEarly: false, found: 10, total: 10,
  firstTry: 8, missed: 0, timeMs: 60000, line: 'a line', date: '2026-11-28T18:15:00Z', results: [] };
const rec = (extra, results = []) => ({ ...g, ...extra, results });
const res = (id, outcome, tries = 1) => ({ id, outcome, tries });
const stats = (...games) => games.reduce((st, x) => recordGame(st, x).stats, emptyStats());
const prefs = { ...DEFAULT_SETTINGS, mode: 'flag-pick', region: 'asia' };
const everything = () => buildExport({ game: save(), prefs, stats: stats(rec({ date: '2026-11-20T10:00:00Z' }, [res('FRA', 'missed', 3)])) }, 'everything', NOW);
const text = (o) => JSON.stringify(o);
const ok = (o, opts) => parseImport(text(o), opts);

test('exportFileName: both kinds, by the local date', () => {
  assert.equal(exportFileName('everything', NOW), 'geogame-2026-11-28.json');
  assert.equal(exportFileName('game', NOW), 'geogame-game-2026-11-28.json');
  assert.equal(exportFileName('everything', new Date(2027, 0, 5)), 'geogame-2027-01-05.json');
});

test('buildExport: the documented shape; parts that do not exist are left out; a game export holds only the game', () => {
  const f = everything();
  assert.deepEqual(Object.keys(f), ['app', 'v', 'kind', 'exportedAt', 'game', 'prefs', 'stats']);
  assert.equal(f.app, 'geogame');
  assert.equal(f.v, 1);
  assert.equal(f.kind, 'everything');
  assert.equal(f.exportedAt, NOW.toISOString());
  assert.deepEqual(f.prefs, { settings: prefs });
  const onlyPrefs = buildExport({ game: null, prefs, stats: emptyStats() }, 'everything', NOW); // nothing to export still works
  assert.deepEqual(Object.keys(onlyPrefs), ['app', 'v', 'kind', 'exportedAt', 'prefs']);
  const gameOnly = buildExport({ game: save(), prefs, stats: stats(rec({}, [])) }, 'game', NOW);
  assert.equal(gameOnly.kind, 'game');
  assert.deepEqual(Object.keys(gameOnly), ['app', 'v', 'kind', 'exportedAt', 'game']);
});

test('round trip: export → parse gives the same parts', () => {
  const f = everything();
  const r = parseImport(text(f));
  assert.equal(r.ok, true);
  assert.deepEqual(r.left, []);
  assert.deepEqual(r.parts.game, f.game);
  assert.deepEqual(r.parts.prefs, f.prefs);
  assert.deepEqual(r.parts.stats, f.stats);
  assert.equal(r.exportedAt, NOW.toISOString());
  const g2 = parseImport(text(buildExport({ game: save(), prefs, stats: null }, 'game', NOW)));
  assert.deepEqual(Object.keys(g2.parts), ['game']);
});

test('rejected files: one plain message each, nothing returned', () => {
  const cases = [
    ['{nope', MSG_NOT_JSON], ['', MSG_NOT_JSON], ['[]', MSG_NOT_OURS], ['5', MSG_NOT_OURS], ['null', MSG_NOT_OURS],
    [text({ app: 'other', v: 1, game: save() }), MSG_NOT_OURS], [text({ v: 1 }), MSG_NOT_OURS],
    [text({ app: 'geogame', v: 2, game: save() }), MSG_VERSION], [text({ app: 'geogame', game: save() }), MSG_VERSION],
    [text({ app: 'geogame', v: 1 }), MSG_NOTHING],
    ['x'.repeat(MAX_IMPORT_BYTES + 1), MSG_TOO_BIG],
  ];
  for (const [input, error] of cases) {
    const r = parseImport(input);
    assert.equal(r.ok, false, input.slice(0, 40));
    assert.equal(r.error, error, input.slice(0, 40));
    assert.equal('parts' in r, false);
  }
  assert.equal(parseImport(undefined).ok, false);
  assert.equal(parseImport(null).ok, false);
});

test('a bad game part is dropped and listed while stats and settings still import', () => {
  for (const [bad, why] of [[{ ...save(), v: 9 }, 'not a valid save'], ['junk', 'not a valid save'], [{ ...save(), game: 5 }, 'not a valid save']]) {
    const f = { ...everything(), game: bad };
    const r = ok(f);
    assert.equal(r.ok, true);
    assert.deepEqual(Object.keys(r.parts).sort(), ['prefs', 'stats']);
    assert.deepEqual(r.left, [`saved game (${why})`]);
  }
});

test('an unknown mode drops the game; a missing mode is a Find game', () => {
  const r = ok({ ...everything(), game: save({ settings: { mode: 'capital-xyz' } }) });
  assert.equal(r.parts.game, undefined);
  assert.deepEqual(r.left, ['saved game (unknown mode "capital-xyz")']);
  assert.ok(ok({ ...everything(), game: save({ settings: {} }) }).parts.game); // an old save without a mode
});

test('canRestore decides: false (or a throw) drops the game, and it is handed the checked save', () => {
  let given;
  const f = everything();
  let r = ok(f, { canRestore: (s) => { given = s; return false; } });
  assert.equal(r.parts.game, undefined);
  assert.deepEqual(r.left, ["saved game (it can't be resumed with this version)"]);
  assert.equal(given.kind, 'game');
  assert.equal(given.round, null);
  r = ok(f, { canRestore: () => { throw new Error('boom'); } });
  assert.equal(r.parts.game, undefined);
  assert.ok(ok(f, { canRestore: () => true }).parts.game);
});

test('settings with junk come back normalised; a non-object is dropped; stats are all-or-nothing', () => {
  let r = ok({ ...everything(), prefs: { settings: { mode: 'bogus', maxTries: 99, timer: 'yes', region: 'narnia', showNames: false } } });
  assert.deepEqual(r.parts.prefs.settings, { ...DEFAULT_SETTINGS, showNames: false });
  r = ok({ ...everything(), prefs: 'x' });
  assert.equal(r.parts.prefs, undefined);
  assert.deepEqual(r.left, ['settings (not valid)']);
  const f = everything();
  r = ok({ ...f, stats: { ...f.stats, history: [{ nope: 1 }] } });
  assert.equal(r.parts.stats, undefined);
  assert.deepEqual(r.left, ['stats (not valid)']);
  assert.ok(r.parts.game && r.parts.prefs);
});

test('a file with only unusable parts is rejected as having nothing usable, naming what was left out', () => {
  const r = ok({ app: 'geogame', v: 1, kind: 'everything', game: 'junk', stats: 5 });
  assert.equal(r.ok, false);
  assert.equal(r.error, MSG_NOTHING);
  assert.deepEqual(r.left, ['saved game (not a valid save)', 'stats (not valid)']);
});

test('a game-kind file ignores settings and stats', () => {
  const r = ok({ ...everything(), kind: 'game' });
  assert.deepEqual(Object.keys(r.parts), ['game']);
});

test('mergeStats: better best wins, a tie keeps the local one; inputs are never changed', () => {
  const local = stats(rec({ found: 10, firstTry: 8, timeMs: 60000, line: 'L', date: '2026-11-01T10:00:00Z' }), rec({ maxTries: 1, found: 5, firstTry: 5, line: 'L1', date: '2026-11-02T10:00:00Z' }));
  const imported = stats(rec({ found: 10, firstTry: 9, timeMs: 90000, line: 'I', date: '2026-11-03T10:00:00Z' }), rec({ maxTries: 1, found: 5, firstTry: 5, line: 'I1', date: '2026-11-04T10:00:00Z' }), rec({ maxTries: 2, found: 7, firstTry: 6, line: 'I2', date: '2026-11-05T10:00:00Z' }));
  const before = JSON.stringify([local, imported]);
  const m = mergeStats(local, imported);
  assert.equal(JSON.stringify([local, imported]), before);
  assert.equal(m.bests['find|-|world|all|3'].firstTry, 9); // the imported one is better
  assert.equal(m.bests['find|-|world|all|1'].line, 'L1'); // tie → local
  assert.equal(m.bests['find|-|world|all|2'].found, 7);   // only in the file
  assert.ok(parseStats(roundTrip(m))); // still a valid stats object
});

test('mergeStats: history is the union without duplicates, newest first, capped at 20; counts add', () => {
  const a = stats(...Array.from({ length: 15 }, (_, i) => rec({ line: `a${i}`, date: `2026-10-${String(i + 1).padStart(2, '0')}T10:00:00Z` }, [res('FRA', 'missed', 3)])));
  const b = stats(...Array.from({ length: 15 }, (_, i) => rec({ line: `b${i}`, date: `2026-11-${String(i + 1).padStart(2, '0')}T10:00:00Z` }, [res('FRA', 'found', 2), res('MLI', 'missed', 3)])));
  const dup = stats(rec({ line: 'a14', date: '2026-10-15T10:00:00Z' }));
  const m = mergeStats(a, b);
  assert.equal(m.history.length, 20);
  assert.deepEqual(m.history[0].line, 'b14');
  assert.ok(m.history.every((h, i) => i === 0 || m.history[i - 1].date >= h.date));
  assert.equal(mergeStats(a, dup).history.length, 15); // same date + line: one entry
  assert.deepEqual(m.countries.find.FRA, [30, 15, 15]);
  assert.deepEqual(m.countries.find.MLI, [15, 15, 0]);
});

test('mergeStats with empty stats returns an equal copy, not the same object', () => {
  const s = stats(rec({}, [res('FRA', 'missed', 3)]));
  const m = mergeStats(s, emptyStats());
  assert.deepEqual(m, s);
  assert.notEqual(m, s);
  assert.notEqual(m.bests, s.bests);
  assert.deepEqual(mergeStats(emptyStats(), s), s);
});

test('describeGame and describeImport put the contents in plain words', () => {
  assert.equal(describeGame(save()), 'Name the country (medium), 1 of 3');
  assert.equal(describeGame(save({ settings: { mode: 'find' } })), 'Find the country, 1 of 3');
  assert.equal(describeGame(save({ kind: 'review', settings: { mode: 'capital-name', level: 'hard' } })), 'Name the capital (hard), review, 1 of 3');
  assert.equal(describeGame(save({ settings: {} })), 'Find the country, 1 of 3');
  const f = ok(everything());
  assert.deepEqual(describeImport(f.parts), ['Stats: 1 game, 1 best', 'Saved game: Name the country (medium), 1 of 3', 'Settings']);
  assert.deepEqual(describeImport({ game: f.parts.game }), ['Saved game: Name the country (medium), 1 of 3']);
});

test('the module is pure: no DOM, storage or clock', () => {
  const src = readFileSync(new URL('../js/transfer.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  for (const word of ['document', 'localStorage', 'sessionStorage', 'window.', 'Date.now', 'new Date(', 'fetch(']) assert.ok(!src.includes(word), word);
});
