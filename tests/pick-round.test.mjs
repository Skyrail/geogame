import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPickRound, newPickData, validatePickData } from '../js/modes/pick-round.js';
import { mulberry32 } from '../js/rng.js';
import { roundTrip } from './helpers/util.mjs';
import { countries as all } from './helpers/data.mjs';

const six = all.filter((c) => ['FRA', 'DEU', 'ITA', 'ESP', 'POL', 'PRT'].includes(c.id));
const make = (opts = {}, fresh = newPickData(six, { rng: mulberry32(3) })) => ({ ...fresh, round: createPickRound(fresh.order, fresh.init, { maxTries: 3, hintFor: (c) => `hint ${c.id}`, ...opts }) });

test('the same seed gives the same order; limit and only cut it', () => {
  assert.deepEqual(newPickData(six, { rng: mulberry32(3) }).order.map((c) => c.id), newPickData(six, { rng: mulberry32(3) }).order.map((c) => c.id));
  assert.equal(newPickData(six, { rng: mulberry32(3), limit: 4 }).order.length, 4);
  assert.deepEqual(newPickData(six, { rng: mulberry32(3), only: ['FRA'] }).order.map((c) => c.id), ['FRA']);
});

test('nothing is selected at the start; without fallback current is null, with it the first unresolved', () => {
  const { round, order } = make();
  assert.equal(round.selected, null);
  assert.equal(round.current, null);
  assert.equal(round.triesLeft, 0);
  assert.equal(round.phase, 'asking');
  assert.equal(make({ fallback: true }).round.current.id, make({ fallback: true }).order[0].id);
});

test('select picks an unresolved country, switching is free, and unknown or done ids are refused', () => {
  const { round, order } = make();
  assert.equal(round.select('ZZZ'), false);
  assert.equal(round.select(order[2].id), true);
  assert.equal(round.current.id, order[2].id);
  assert.equal(round.select(order[4].id), true);
  assert.equal(round.current.id, order[4].id);
  round.correct();
  assert.equal(round.select(order[4].id), false); // done
  assert.equal(round.selected, null);
});

test('each country keeps its own tries across switches', () => {
  const { round, order } = make();
  const [a, b] = order;
  round.select(a.id);
  assert.equal(round.miss('XXX', 5).triesLeft, 2);
  round.select(b.id);
  assert.equal(round.triesLeft, 3);
  assert.equal(round.miss('XXX', 5).triesLeft, 2);
  round.miss('XXX', 5);
  round.select(a.id);
  assert.equal(round.triesLeft, 2);
  assert.equal(round.triesLeftFor(b.id), 1);
});

test('the last try gives the hint and resolves the country at once, clearing the selection', () => {
  const { round, order } = make();
  round.select(order[0].id);
  assert.equal(round.miss('x', 1).hint, null);
  const r2 = round.miss('x', 1);
  assert.equal(r2.hint, `hint ${order[0].id}`);
  assert.equal(round.hint, `hint ${order[0].id}`);
  const r3 = round.miss('x', 1);
  assert.equal(r3.revealed, true);
  assert.equal(r3.targetId, order[0].id);
  assert.equal(round.selected, null);
  assert.deepEqual(round.results, [{ id: order[0].id, outcome: 'missed', tries: 3 }]);
  assert.equal(round.isDone(order[0].id), true);
});

test('skip needs a current country, resolves at once and keeps the tries used', () => {
  const { round, order } = make();
  assert.equal(round.skip().type, 'ignored');
  round.select(order[1].id);
  round.miss('x', 1);
  assert.deepEqual(round.skip(), { type: 'revealed', id: order[1].id, reason: 'skipped' });
  assert.deepEqual(round.results, [{ id: order[1].id, outcome: 'missed', tries: 1 }]);
  assert.equal(round.selected, null);
});

test('correct resolves in the order played; stats count it; the game completes', () => {
  const { round, order } = make();
  for (const c of [...order].reverse()) { round.select(c.id); assert.equal(round.correct().id, c.id); }
  assert.deepEqual(round.results.map((r) => r.id), [...order].reverse().map((c) => c.id));
  assert.deepEqual(round.stats, { found: 6, missed: 0, total: 6, remaining: 0, firstTry: 6 });
  assert.equal(round.isComplete(), true);
  assert.equal(round.phase, 'complete');
  assert.equal(round.current, null);
  assert.equal(round.correct().type, 'ignored');
});

test('endEarly marks everything left as unreached', () => {
  const { round, order } = make();
  round.select(order[0].id);
  round.correct();
  const r = round.endEarly();
  assert.equal(r.type, 'ended');
  assert.equal(r.unreached.length, 5);
  assert.equal(round.endedEarly, true);
  assert.ok(round.isComplete());
  assert.equal(round.stats.found, 1);
  assert.equal(round.endEarly().type, 'ignored');
});

test('save and restore keeps the log, tries and selection', () => {
  const { round, order } = make();
  round.select(order[0].id);
  round.correct();
  round.select(order[1].id);
  round.miss('x', 1);
  const data = roundTrip(round.toJSON());
  const valid = validatePickData(six, data, 3);
  assert.ok(valid);
  const back = createPickRound(valid.order, valid.init, { maxTries: 3 });
  assert.deepEqual(back.toJSON(), round.toJSON());
  assert.equal(back.current.id, order[1].id);
  assert.equal(back.triesLeft, 2);
});

test('validation refuses bad saves', () => {
  const { round, order } = make();
  round.select(order[0].id);
  round.correct();
  round.select(order[1].id);
  round.miss('x', 1);
  const good = round.toJSON();
  const bad = (patch) => validatePickData(six, { ...good, ...patch }, 3);
  assert.ok(bad({}));
  assert.equal(validatePickData(six, null), null);
  assert.equal(bad({ order: [...good.order, good.order[0]] }), null);
  assert.equal(bad({ order: ['ZZZ'] }), null);
  assert.equal(bad({ log: 'x' }), null);
  assert.equal(bad({ log: [[order[0].id, 'found', 0]] }), null);
  assert.equal(bad({ misses: { [order[1].id]: 3 } }), null);   // no tries left: should have been resolved
  assert.equal(bad({ misses: { [order[0].id]: 1 } }), null);   // resolved
  assert.equal(bad({ selected: order[0].id }), null);          // resolved
  assert.equal(bad({ selected: 'ZZZ' }), null);
  assert.equal(bad({ misses: [] }), null);
});
