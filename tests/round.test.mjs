import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRound, extendRound, validateRoundData } from '../js/modes/round.js';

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

test('miss() reveals on the last try', () => {
  const r = fresh({ maxTries: 2 });
  assert.equal(r.miss(), false);
  assert.equal(r.miss(), true);
  assert.equal(r.phase, 'revealed');
  assert.deepEqual(r.results, [{ id: 'A', outcome: 'missed', tries: 2 }]);
  assert.equal(r.next().id, 'B');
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
  assert.equal(r.endEarly().type, 'ignored');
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
