import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRound, extendRound, newRoundData, validateRoundData } from '../js/modes/round.js';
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
  const v = validateRoundData(countries, JSON.parse(JSON.stringify(r.toJSON())), 3);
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
