import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundTrip } from './helpers/util.mjs';
import { bestKey, isBetter, recordGame, weakest, formatBest, formatDate, emptyStats, parseStats, HISTORY_LIMIT } from '../js/stats.js';

const base = { mode: 'find', level: 'medium', region: null, count: null, maxTries: 3, poolSize: 198, kind: 'game', endedEarly: false,
  found: 10, total: 10, firstTry: 8, missed: 0, timeMs: 60000, line: 'a line', date: '2026-11-28T18:15:00Z', results: [] };
const res = (id, outcome, tries = 1) => ({ id, outcome, tries });

test('bestKey: level only for modes with one, world/region, count all when null or >= the pool, timer ignored', () => {
  assert.equal(bestKey({ mode: 'name', level: 'hard', region: 'europe', count: null, maxTries: 3 }, 49), 'name|hard|europe|all|3');
  assert.equal(bestKey({ mode: 'find', level: 'hard', region: null, count: 20, maxTries: 1 }, 198), 'find|-|world|20|1');
  assert.equal(bestKey({ mode: 'flag-name', level: 'easy', region: null, count: null, maxTries: 2 }, 198), 'flag-name|-|world|all|2');
  assert.equal(bestKey({ mode: 'flag-pick', level: 'easy', region: 'caribbean', count: 50, maxTries: 5 }, 13), 'flag-pick|easy|caribbean|all|5');
  assert.equal(bestKey({ mode: 'find', region: 'europe', count: 50, maxTries: 3 }, 50), 'find|-|europe|all|3');
  assert.equal(bestKey({ mode: 'find', region: 'europe', count: 50, maxTries: 3 }, 51), 'find|-|europe|50|3');
  assert.equal(bestKey({ ...base, timer: true, maxTries: 3 }, 198), bestKey({ ...base, timer: false, maxTries: 3 }, 198));
});

test('bestKey: Name the capital keeps its level, Find the capital has none', () => {
  assert.equal(bestKey({ mode: 'capital-name', level: 'hard', region: 'europe', count: null, maxTries: 3 }, 49), 'capital-name|hard|europe|all|3');
  assert.equal(bestKey({ mode: 'capital-find', level: 'hard', region: 'europe', count: null, maxTries: 3 }, 49), 'capital-find|-|europe|all|3');
});

test('isBetter: found, then first try, then a time; a tie keeps the old one', () => {
  const old = { found: 10, total: 10, firstTry: 8, timeMs: 60000 };
  assert.equal(isBetter(old, null), true);
  assert.equal(isBetter({ ...old, found: 11 }, old), true);
  assert.equal(isBetter({ ...old, found: 9, firstTry: 9 }, old), false);
  assert.equal(isBetter({ ...old, firstTry: 9, timeMs: 90000 }, old), true);
  assert.equal(isBetter({ ...old, firstTry: 7, timeMs: 1 }, old), false);
  assert.equal(isBetter({ ...old, timeMs: 59000 }, old), true);
  assert.equal(isBetter({ ...old, timeMs: 61000 }, old), false);
  assert.equal(isBetter(old, old), false);
  assert.equal(isBetter({ ...old, timeMs: null }, old), false);          // no time doesn't beat a time
  assert.equal(isBetter(old, { ...old, timeMs: null }), true);           // a time beats no time
  assert.equal(isBetter({ ...old, timeMs: null }, { ...old, timeMs: null }), false);
});

test('recordGame: the first finished game is a best; a worse one is not; the input is untouched', () => {
  const s0 = emptyStats();
  const a = recordGame(s0, base);
  assert.equal(a.newBest, true);
  assert.deepEqual(s0, emptyStats());
  assert.deepEqual(a.stats.bests['find|-|world|all|3'], { found: 10, total: 10, firstTry: 8, timeMs: 60000, date: base.date, line: 'a line' });
  assert.equal(a.stats.history[0].best, true);
  const b = recordGame(a.stats, { ...base, firstTry: 5 });
  assert.equal(b.newBest, false);
  assert.equal(b.stats.bests['find|-|world|all|3'].firstTry, 8);
  assert.equal(b.stats.history[0].best, false);
  const c = recordGame(b.stats, { ...base, firstTry: 9 });
  assert.equal(c.newBest, true);
  assert.equal(c.stats.bests['find|-|world|all|3'].firstTry, 9);
});

test('recordGame: reviews, practice and ended-early games never set a best, but are in the history', () => {
  let st = emptyStats();
  for (const extra of [{ kind: 'review' }, { kind: 'practice' }, { endedEarly: true }]) {
    const r = recordGame(st, { ...base, ...extra });
    assert.equal(r.newBest, false);
    st = r.stats;
  }
  assert.deepEqual(st.bests, {});
  assert.equal(st.history.length, 3);
  assert.deepEqual(st.history.map((h) => [h.kind, h.endedEarly]), [['game', true], ['practice', false], ['review', false]]);
});

test('recordGame: the best has a null time when the timer was off; bests are kept per key', () => {
  let r = recordGame(emptyStats(), { ...base, timeMs: null });
  assert.equal(r.stats.bests['find|-|world|all|3'].timeMs, null);
  r = recordGame(r.stats, { ...base, maxTries: 1 });
  assert.deepEqual(Object.keys(r.stats.bests).sort(), ['find|-|world|all|1', 'find|-|world|all|3']);
  r = recordGame(r.stats, base); // a timed game beats the untimed best on equal found and first try
  assert.equal(r.newBest, true);
});

test('history: newest first, capped at 20', () => {
  let st = emptyStats();
  for (let i = 0; i < 25; i++) st = recordGame(st, { ...base, found: i, date: `2026-11-${String(i + 1).padStart(2, '0')}T10:00:00Z` }).stats;
  assert.equal(st.history.length, HISTORY_LIMIT);
  assert.equal(st.history[0].found, 24);
  assert.equal(st.history.at(-1).found, 5);
});

test('per-country record: per mode; unreached ignored; reviews and practice count', () => {
  const results = [res('FRA', 'found', 1), res('PER', 'found', 2), res('MLI', 'missed', 3), res('CHL', 'unreached', 0)];
  let st = recordGame(emptyStats(), { ...base, results }).stats;
  assert.deepEqual(st.countries.find, { FRA: [1, 0, 0], PER: [1, 0, 1], MLI: [1, 1, 0] });
  st = recordGame(st, { ...base, kind: 'review', results: [res('MLI', 'missed', 3), res('PER', 'found', 1)] }).stats;
  st = recordGame(st, { ...base, mode: 'flag-pick', kind: 'practice', results: [res('MLI', 'missed', 1)] }).stats;
  assert.deepEqual(st.countries.find, { FRA: [1, 0, 0], PER: [2, 0, 1], MLI: [2, 2, 0] });
  assert.deepEqual(st.countries['flag-pick'], { MLI: [1, 1, 0] });
});

test('weakest: scored (missed + 0.5 shaky) / seen; mode and pool only; ties → more seen, then name; top n', () => {
  const st = emptyStats();
  st.countries.find = { AAA: [4, 2, 0], BBB: [2, 1, 0], CCC: [2, 0, 2], DDD: [5, 0, 0], EEE: [1, 1, 0], ZZZ: [3, 3, 0] };
  st.countries.name = { AAA: [1, 1, 0] };
  const names = { AAA: 'Zed', BBB: 'Bee', CCC: 'Cee', EEE: 'Eee', ZZZ: 'Zzz' };
  const ids = (n, pool = Object.keys(names)) => weakest(st, 'find', pool, n, (id) => names[id]).map((w) => w.id);
  // scores: ZZZ 1, EEE 1, AAA .5, BBB .5, CCC .5; DDD has none
  assert.deepEqual(ids(10), ['ZZZ', 'EEE', 'AAA', 'BBB', 'CCC']); // ZZZ saw 3 > EEE 1; AAA saw 4 > BBB 2 = CCC 2 → Bee before Cee
  assert.deepEqual(ids(2), ['ZZZ', 'EEE']);
  assert.deepEqual(ids(10, ['BBB', 'DDD', 'QQQ']), ['BBB']);      // pool filter; no record or no weakness: out
  assert.deepEqual(weakest(st, 'flag-name', ['AAA'], 10), []);
  assert.deepEqual(weakest(st, 'find', ['ZZZ'], 10)[0], { id: 'ZZZ', seen: 3, missed: 3, shaky: 0 });
  assert.equal(weakest(st, 'find', Object.keys(names)).length, 5);
});

test('formatBest and formatDate', () => {
  assert.equal(formatBest({ found: 47, total: 49, firstTry: 41, timeMs: 723000 }), '47 / 49 · 41 first try · 12:03');
  assert.equal(formatBest({ found: 47, total: 49, firstTry: 41, timeMs: null }), '47 / 49 · 41 first try');
  assert.equal(formatDate(new Date('2026-11-28T18:15:00Z'), 'UTC'), '28 Nov, 18:15');
  assert.equal(formatDate('2026-11-28T18:15:00Z', 'UTC'), '28 Nov, 18:15');
  assert.equal(formatDate('nonsense'), '');
});

test('parseStats: a recorded object passes; wrong version or shape → null', () => {
  const st = recordGame(emptyStats(), { ...base, results: [res('FRA', 'found', 1)] }).stats;
  assert.deepEqual(parseStats(roundTrip(st)), st);
  assert.deepEqual(parseStats(emptyStats()), emptyStats());
  for (const bad of [null, 5, [], {}, { ...st, v: 2 }, { ...st, bests: [] }, { ...st, history: {} }, { ...st, countries: [] },
    { ...st, history: [{ nope: 1 }] }, { ...st, countries: { find: { FRA: [1, 0] } } }, { ...st, countries: { find: { FRA: [0, 0, 0] } } },
    { ...st, bests: { k: { found: 'x' } } }, { ...st, history: new Array(21).fill(st.history[0]) }]) {
    assert.equal(parseStats(bad), null, JSON.stringify(bad)?.slice(0, 60));
  }
});

test('bestKey: a countdown adds a t-segment, only when on; existing keys are unchanged', () => {
  const o = { mode: 'name', level: 'hard', region: 'europe', count: null, maxTries: 3 };
  assert.equal(bestKey(o, 49), 'name|hard|europe|all|3');
  assert.equal(bestKey({ ...o, countdown: 0 }, 49), 'name|hard|europe|all|3');
  assert.equal(bestKey({ ...o, countdown: 20 }, 49), 'name|hard|europe|all|3|t20');
  assert.equal(bestKey({ ...o, countdown: 60 }, 49), 'name|hard|europe|all|3|t60');
  assert.notEqual(bestKey({ ...o, countdown: 10 }, 49), bestKey({ ...o, countdown: 20 }, 49));
  assert.equal(bestKey({ mode: 'find', level: 'x', region: null, count: 20, maxTries: 1, countdown: 30 }, 198), 'find|-|world|20|1|t30');
});

test('recordGame: a timed game sets its own best and never touches the untimed one', () => {
  let st = recordGame(emptyStats(), base).stats;
  const r = recordGame(st, { ...base, countdown: 20, firstTry: 3 }); // worse than the untimed best, but a different key
  assert.equal(r.newBest, true);
  assert.deepEqual(Object.keys(r.stats.bests).sort(), ['find|-|world|all|3', 'find|-|world|all|3|t20']);
  assert.equal(r.stats.bests['find|-|world|all|3'].firstTry, 8);
});

// --- M21: any-order games have their own bests
test('bestKey: an any-order Name game adds |ao last; existing keys are unchanged', () => {
  const s = { mode: 'name', level: 'hard', region: 'europe', count: null, maxTries: 3 };
  assert.equal(bestKey(s, 46), 'name|hard|europe|all|3');
  assert.equal(bestKey({ ...s, anyOrder: false }, 46), 'name|hard|europe|all|3');
  assert.equal(bestKey({ ...s, anyOrder: true }, 46), 'name|hard|europe|all|3|ao');
  assert.equal(bestKey({ ...s, anyOrder: true, countdown: 20 }, 46), 'name|hard|europe|all|3|ao'); // no countdown in any order
  assert.equal(bestKey({ ...s, countdown: 20 }, 46), 'name|hard|europe|all|3|t20');
  assert.equal(bestKey({ ...s, mode: 'find', anyOrder: true }, 46), 'find|-|europe|all|3'); // ignored outside Name the country
});
