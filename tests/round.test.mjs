import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundTrip } from './helpers/util.mjs';
import { createRound, extendRound, isShaky, newRoundData, reviewIds, validateRoundData } from '../js/modes/round.js';
import { mulberry32 } from '../js/rng.js';

const C = (id) => ({ id, name: id });
const countries = ['A', 'B', 'C'].map(C);
const fresh = (opts = {}) => createRound(countries, { index: 0, misses: 0, phase: null, log: [] }, opts);

test('starts asking the first country with all tries', () => {
  const r = fresh({ maxTries: 3 });
  assert.equal(r.phase, 'asking');
  assert.equal(r.current.id, 'A');
  assert.equal(r.triesLeft, 3);
});

test('correct() logs a find with misses + 1 tries and moves on', () => {
  const r = fresh();
  r.miss();
  r.correct();
  assert.deepEqual(r.results, [{ id: 'A', outcome: 'found', tries: 2 }]);
  assert.equal(r.current.id, 'B');
  assert.equal(r.misses, 0);
  assert.ok(r.isDone('A'));
});

test('miss() gives the wrong result, the hint on the last try, and reveals on the last one', () => {
  const r = fresh({ maxTries: 3, hintFor: (t) => `hint ${t.id}` });
  assert.deepEqual(r.miss('X', 12), { type: 'wrong', id: 'X', km: 12, triesLeft: 2, hint: null });
  assert.equal(r.hint, null);
  assert.deepEqual(r.miss('Y', null), { type: 'wrong', id: 'Y', km: null, triesLeft: 1, hint: 'hint A' });
  assert.equal(r.hint, 'hint A');
  assert.deepEqual(r.miss('Z', 3), { type: 'wrong', id: 'Z', km: 3, triesLeft: 0, hint: 'hint A', revealed: true, targetId: 'A' });
  assert.equal(r.phase, 'revealed');
  assert.deepEqual(r.results, [{ id: 'A', outcome: 'missed', tries: 3 }]);
  assert.equal(r.next().id, 'B');
  assert.equal(r.hint, null);
});

test('with one try there is never a hint', () => {
  const r = fresh({ maxTries: 1, hintFor: () => 'hint' });
  const out = r.miss('X', 1);
  assert.equal(out.hint, null);
  assert.equal(out.revealed, true);
  assert.equal(r.hint, null);
});

test('skip logs the tries used so far; results is a copy', () => {
  const r = fresh();
  r.miss('X', 1);
  r.skip();
  assert.deepEqual(r.results, [{ id: 'A', outcome: 'missed', tries: 1 }]);
  r.results.pop();
  assert.equal(r.results.length, 1);
});

test('skip, next and the end of the game', () => {
  const r = fresh();
  assert.equal(r.next().type, 'ignored');
  assert.equal(r.skip().reason, 'skipped');
  assert.equal(r.skip().type, 'ignored');
  r.next(); r.correct(); r.correct();
  assert.ok(r.isComplete());
  assert.equal(r.triesLeft, 0);
  assert.deepEqual(r.stats, { found: 2, missed: 1, total: 3, remaining: 0, firstTry: 2 });
});

test('endEarly marks the rest unreached', () => {
  const r = fresh();
  r.correct();
  const out = r.endEarly();
  assert.deepEqual(out.unreached, ['B', 'C']);
  assert.ok(r.endedEarly && r.isComplete());
  assert.equal(r.results.at(-1).tries, 0);
  for (const fn of ['endEarly', 'skip', 'next']) assert.equal(r[fn]().type, 'ignored');
});

test('endEarly from revealed does not log the revealed country twice', () => {
  const r = fresh();
  r.skip();
  assert.deepEqual(r.endEarly().unreached, ['B', 'C']);
  assert.deepEqual(r.results.map((e) => e.outcome), ['missed', 'unreached', 'unreached']);
});

test('newRoundData: seeded shuffle, cut to a valid limit', () => {
  const many = Array.from({ length: 30 }, (_, i) => C(`K${i}`));
  const ids = (d) => d.order.map((c) => c.id);
  const a = newRoundData(many, { rng: mulberry32(1), limit: 10 });
  assert.equal(a.order.length, 10);
  assert.deepEqual(ids(a), ids(newRoundData(many, { rng: mulberry32(1), limit: 10 })));
  assert.notDeepEqual(ids(a), ids(newRoundData(many, { rng: mulberry32(2), limit: 10 })));
  for (const limit of [null, 0, 500, -5, 2.5]) assert.equal(newRoundData(many, { limit }).order.length, 30, `limit ${limit}`);
  assert.deepEqual(a.init, { index: 0, misses: 0, phase: null, log: [] });
});

test('toJSON round-trips through validateRoundData', () => {
  const r = fresh();
  r.correct(); r.miss();
  const v = validateRoundData(countries, roundTrip(r.toJSON()), 3);
  assert.deepEqual(v.order.map((c) => c.id), ['A', 'B', 'C']);
  const r2 = createRound(v.order, v.init, { maxTries: 3 });
  assert.deepEqual(r2.toJSON(), r.toJSON());
});

test('validateRoundData rejects bad data', () => {
  const good = fresh().toJSON();
  assert.equal(validateRoundData(countries, null), null);
  assert.equal(validateRoundData(countries, { ...good, order: ['A', 'A', 'B'] }), null);
  assert.equal(validateRoundData(countries, { ...good, order: ['A', 'Z'] }), null);
  assert.equal(validateRoundData(countries, { ...good, misses: 3 }, 3), null);
  assert.equal(validateRoundData(countries, { ...good, phase: 'weird' }), null);
  assert.equal(validateRoundData(countries, { ...good, log: [['A', 'found', 1]] }), null);
  // Mid-game: A found, one miss on B.
  const r = fresh();
  r.correct(); r.miss('X', 1);
  const mid = r.toJSON();
  assert.ok(validateRoundData(countries, mid));
  const bad = (patch) => validateRoundData(countries, { ...structuredClone(mid), ...patch });
  for (const patch of [
    { order: [] }, { order: 'A' },
    { index: 3 }, { index: -1 }, { index: 1.5 },
    { misses: -1 },
    { phase: 'complete' }, { phase: 'revealed' },                   // revealed needs B in the log
    { log: [] }, { log: 'nope' }, { log: [['B', 'found', 1]] },     // too short, not a list, wrong id
    { log: [['A', 'unreached', 0]] }, { log: [['A', 'found', 0]] }, // bad outcome; found needs ≥ 1 try
  ]) assert.equal(bad(patch), null, JSON.stringify(patch));
});

test('onAdvance fires each time a country comes up next', () => {
  let n = 0;
  const r = fresh({ onAdvance: () => n++ });
  r.correct(); r.skip(); r.next();
  assert.equal(n, 2);
});

test('extendRound keeps getters live and adds members', () => {
  const r = fresh();
  const g = extendRound(r, { hello: () => 'hi' });
  r.correct();
  assert.equal(g.current.id, 'B');
  assert.equal(g.hello(), 'hi');
});

test('reviewIds: missed and shaky (found after a wrong try) in play order; unreached left out', () => {
  const results = [
    { id: 'A', outcome: 'found', tries: 1 },
    { id: 'B', outcome: 'missed', tries: 3 },
    { id: 'C', outcome: 'found', tries: 2 },
    { id: 'D', outcome: 'missed', tries: 0 },   // skipped
    { id: 'E', outcome: 'found', tries: 3 },
    { id: 'F', outcome: 'unreached', tries: 0 },
  ];
  assert.deepEqual(reviewIds(results), ['B', 'C', 'D', 'E']);
});

test('reviewIds: empty for no results, a perfect game, or only unreached', () => {
  assert.deepEqual(reviewIds([]), []);
  assert.deepEqual(reviewIds([{ id: 'A', outcome: 'found', tries: 1 }, { id: 'B', outcome: 'found', tries: 1 }]), []);
  assert.deepEqual(reviewIds([{ id: 'A', outcome: 'unreached', tries: 0 }]), []);
});

test('reviewIds follows a real round, including a 1-try game (no shaky countries)', () => {
  const r = fresh({ maxTries: 3 });
  r.miss('X'); r.correct();          // A: shaky
  r.skip(); r.next();                // B: missed
  r.correct();                       // C: first try
  assert.deepEqual(reviewIds(r.results), ['A', 'B']);
  const one = fresh({ maxTries: 1 });
  one.correct(); one.miss('X'); one.next(); one.correct();
  assert.deepEqual(reviewIds(one.results), ['B']);
});

test('newRoundData only: just those countries, shuffled with the rng, limit ignored', () => {
  const pool = ['A', 'B', 'C', 'D', 'E', 'F'].map(C);
  const a = newRoundData(pool, { rng: mulberry32(5), only: ['B', 'E', 'F'], limit: 1 });
  const b = newRoundData(pool, { rng: mulberry32(5), only: ['B', 'E', 'F'] });
  assert.deepEqual(a.order.map((c) => c.id), b.order.map((c) => c.id));
  assert.deepEqual(a.order.map((c) => c.id).sort(), ['B', 'E', 'F']);
  assert.deepEqual(a.init, { index: 0, misses: 0, phase: null, log: [] });
  assert.deepEqual(newRoundData(pool, { only: ['B', 'NOPE'] }).order.map((c) => c.id), ['B']);
  assert.equal(newRoundData(pool, { only: [] }).order.length, 0);
  assert.equal(newRoundData(pool, { only: null, limit: 2 }).order.length, 2); // null = a normal game
});

test('isShaky: found after a wrong try only', () => {
  assert.equal(isShaky({ id: 'A', outcome: 'found', tries: 1 }), false);
  assert.equal(isShaky({ id: 'A', outcome: 'found', tries: 2 }), true);
  assert.equal(isShaky({ id: 'A', outcome: 'missed', tries: 3 }), false);
  assert.equal(isShaky({ id: 'A', outcome: 'unreached', tries: 0 }), false);
});

test('timeout() reveals the asking country as missed, keeping the tries used (at least 1)', () => {
  const r = fresh({ maxTries: 3 });
  assert.deepEqual(r.timeout(), { type: 'revealed', id: 'A', reason: 'timeout' });
  assert.equal(r.phase, 'revealed');
  assert.deepEqual(r.results, [{ id: 'A', outcome: 'missed', tries: 1 }]); // no wrong answers: still missed, not skipped (0 tries)
  assert.equal(r.next().id, 'B');
  r.miss('X', 1);
  r.miss('Y', 1);
  r.timeout();
  assert.deepEqual(r.results[1], { id: 'B', outcome: 'missed', tries: 2 });
});

test('skip() still logs 0 tries, so a time-out and a skip can be told apart', () => {
  const r = fresh();
  r.skip();
  assert.equal(r.results[0].tries, 0);
});

test('timeout() is ignored when revealed or complete, and does nothing twice', () => {
  const r = fresh({ maxTries: 1 });
  r.timeout();
  assert.deepEqual(r.timeout(), { type: 'ignored' });
  assert.equal(r.results.length, 1);
  r.next();   // B
  r.skip();
  r.next();   // C
  r.skip();
  r.next();
  assert.equal(r.phase, 'complete');
  assert.deepEqual(r.timeout(), { type: 'ignored' });
});

test('a timed-out country is counted as missed and is saved in a shape validateRoundData accepts', () => {
  const r = fresh({ maxTries: 3 });
  r.timeout();
  assert.deepEqual(r.stats, { found: 0, missed: 1, total: 3, remaining: 2, firstTry: 0 });
  assert.ok(r.isDone('A'));
  const json = roundTrip(r.toJSON());
  assert.ok(validateRoundData(countries, json, 3));
  const one = createRound(countries, { index: 0, misses: 0, phase: null, log: [] }, { maxTries: 1 });
  one.timeout();
  assert.ok(validateRoundData(countries, one.toJSON(), 1));
});

test('timeout() works for a round extended by a mode (find, name and pick-flag share it)', () => {
  const r = extendRound(fresh(), { extra() { return 1; } });
  assert.equal(r.timeout().reason, 'timeout');
  assert.equal(r.phase, 'revealed');
});

test('timeout() is on every mode\'s game (Find, Name and Pick the flag)', async () => {
  const { createFindCountry } = await import('../js/modes/find-country.js');
  const { createNameCountry } = await import('../js/modes/name-country.js');
  const { createFlagPick } = await import('../js/modes/flag-pick.js');
  const list = ['AAA', 'BBB', 'CCC', 'DDD', 'EEE'].map((id) => ({ id, name: id, polygons: [], subregion: 'S', altNames: [] }));
  for (const [label, make] of [
    ['find', () => createFindCountry(list, { rng: mulberry32(1) })],
    ['name easy', () => createNameCountry(list, { rng: mulberry32(1), level: 'easy', all: list, nearestFn: (t, p, n) => p.filter((c) => c.id !== t.id).slice(0, n) })],
    ['name hard', () => createNameCountry(list, { rng: mulberry32(1), level: 'hard', all: list })],
    ['pick the flag', () => createFlagPick(list, { rng: mulberry32(1), level: 'easy', all: list, nearestFn: (t, p, n) => p.filter((c) => c.id !== t.id).slice(0, n) })],
  ]) {
    const g = make();
    const id = g.current.id;
    assert.deepEqual(g.timeout(), { type: 'revealed', id, reason: 'timeout' }, label);
    assert.equal(g.phase, 'revealed', label);
    assert.deepEqual(g.results, [{ id, outcome: 'missed', tries: 1 }], label);
    assert.equal(g.next().type, 'next', label);
  }
});
