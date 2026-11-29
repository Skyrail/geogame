import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFlagMatch, restoreFlagMatch, TRAY_SIZE } from '../js/modes/flag-match.js';
import { mulberry32 } from '../js/rng.js';
import { reviewIds } from '../js/modes/round.js';
import { countries as all } from './helpers/data.mjs';

const europe = all.filter((c) => ['FRA', 'DEU', 'ITA', 'ESP', 'POL', 'PRT', 'GRC', 'SWE', 'NOR', 'FIN', 'AUT', 'CHE'].includes(c.id));
const make = (opts = {}) => createFlagMatch(europe, { rng: mulberry32(42), distanceFn: () => 100, ...opts });
const otherThan = (game, id) => europe.find((c) => c.id !== id && !game.isDone(c.id)).id;

test('the same seed gives the same order and tray, and the tray is the first 8 unresolved', () => {
  const a = make(), b = make();
  assert.deepEqual(a.tray(), b.tray());
  assert.equal(a.tray().length, TRAY_SIZE);
  assert.equal(a.tray(6).length, 6);
  assert.deepEqual(a.tray(6), a.tray().slice(0, 6));
  assert.notDeepEqual(a.tray(), createFlagMatch(europe, { rng: mulberry32(7) }).tray());
});

test('current is the first flag until one is selected; select only takes tray flags', () => {
  const g = make();
  const [first, second] = g.tray();
  assert.equal(g.current.id, first);
  assert.equal(g.select(second).type, 'selected');
  assert.equal(g.current.id, second);
  const outside = europe.map((c) => c.id).find((id) => !g.tray().includes(id));
  assert.equal(g.select(outside).type, 'ignored');
  assert.equal(g.select('ZZZ').type, 'ignored');
  assert.equal(g.current.id, second);
});

test('a correct drop resolves the flag, removes it from the tray and refills it', () => {
  const g = make();
  const before = g.tray();
  const r = g.drop(before[2], before[2]);
  assert.deepEqual(r, { type: 'correct', id: before[2] });
  assert.ok(!g.tray().includes(before[2]));
  assert.equal(g.tray().length, TRAY_SIZE); // refilled from the pool of 12
  assert.deepEqual(g.stats, { found: 1, missed: 0, total: 12, remaining: 11, firstTry: 1 });
  assert.equal(g.selected, null);
});

test('each flag keeps its own tries; a wrong drop uses one and says how far', () => {
  const g = make({ maxTries: 3 });
  const [a, b] = g.tray();
  const r = g.drop(a, otherThan(g, a), [0, 0]);
  assert.deepEqual([r.type, r.triesLeft, r.km, r.flagId, r.revealed], ['wrong', 2, 100, a, undefined]);
  assert.equal(g.triesLeftFor(a), 2);
  assert.equal(g.triesLeftFor(b), 3);
  g.select(b);
  assert.equal(g.triesLeft, 3);
  g.select(a);
  assert.equal(g.triesLeft, 2);
});

test('free drops: the ocean (no id), a finished country and an unknown flag change nothing', () => {
  const g = make();
  const [a, b] = g.tray();
  g.drop(a, a);
  const snap = JSON.stringify(g.toJSON());
  assert.equal(g.drop(b, null).type, 'ignored');
  assert.equal(g.drop(b, a).type, 'ignored'); // a is already green
  assert.equal(g.drop('ZZZ', b).type, 'ignored');
  assert.equal(g.click(null).type, 'ignored');
  // the failed drops selected nothing new beyond what select() did for b:
  assert.equal(g.triesLeftFor(b), 3);
  assert.ok(JSON.stringify(g.toJSON()).includes('"misses":{}'), snap);
});

test('the last try reveals the flag as missed, with the hint on the way', () => {
  const g = make({ maxTries: 3 });
  const a = g.tray()[0];
  const r1 = g.drop(a, otherThan(g, a));
  assert.equal(r1.hint, null);
  const r2 = g.click(otherThan(g, a));
  assert.equal(typeof r2.hint, 'string'); // the subregion, on the last try
  assert.equal(g.hint, europe.find((c) => c.id === a).subregion);
  const r3 = g.click(otherThan(g, a));
  assert.deepEqual([r3.revealed, r3.targetId, r3.triesLeft], [true, a, 0]);
  assert.ok(g.isDone(a));
  assert.deepEqual(g.results[0], { id: a, outcome: 'missed', tries: 3 });
  assert.equal(g.stats.missed, 1);
});

test('no hint with one try, or when hints are off', () => {
  const one = make({ maxTries: 1 });
  assert.equal(one.hint, null);
  const r = one.click(otherThan(one, one.current.id));
  assert.equal(r.revealed, true);
  assert.equal(r.hint, null);
  const off = make({ hints: false });
  off.click(otherThan(off, off.current.id)); off.click(otherThan(off, off.current.id));
  assert.equal(off.hint, null);
});

test('skip resolves the selected flag (or the first) as missed with no Next', () => {
  const g = make();
  const [a, b] = g.tray();
  g.select(b);
  assert.deepEqual(g.skip(), { type: 'revealed', id: b, reason: 'skipped' });
  assert.equal(g.current.id, a); // back to the first
  assert.deepEqual(g.skip(), { type: 'revealed', id: a, reason: 'skipped' });
  assert.deepEqual(g.results.map((r) => [r.outcome, r.tries]), [['missed', 0], ['missed', 0]]);
});

test('plays to the end: complete, stats, results, review ids', () => {
  const g = make({ maxTries: 2 });
  const bad = g.tray()[0];
  g.drop(bad, otherThan(g, bad)); // one wrong try, then found: shaky
  g.click(bad);
  while (!g.isComplete()) g.click(g.current.id);
  assert.equal(g.phase, 'complete');
  assert.equal(g.current, null);
  assert.equal(g.tray().length, 0);
  assert.deepEqual(g.stats, { found: 12, missed: 0, total: 12, remaining: 0, firstTry: 11 });
  assert.deepEqual(reviewIds(g.results), [bad]);
});

test('limit and only: a short game and a review set', () => {
  assert.equal(make({ limit: 5 }).stats.total, 5);
  const g = make({ only: ['FRA', 'ITA'] });
  assert.deepEqual([...g.tray()].sort(), ['FRA', 'ITA']);
});

test('endEarly marks everything left as unreached', () => {
  const g = make();
  g.click(g.current.id);
  const r = g.endEarly();
  assert.equal(r.unreached.length, 11);
  assert.ok(g.isComplete() && g.endedEarly);
  assert.equal(g.results.filter((x) => x.outcome === 'unreached').length, 11);
});

test('save and restore keep the tray, the tries and the selection', () => {
  const g = make({ maxTries: 3 });
  const [a, b, c] = g.tray();
  g.drop(a, a);
  g.drop(b, otherThan(g, b));
  g.select(c);
  const data = JSON.parse(JSON.stringify(g.toJSON()));
  assert.equal(data.selected, c);
  assert.deepEqual(data.misses, { [b]: 1 });
  const r = restoreFlagMatch(europe, data, { maxTries: 3 });
  assert.deepEqual(r.toJSON(), g.toJSON());
  assert.deepEqual(r.tray(), g.tray());
  assert.equal(r.current.id, c);
  assert.equal(r.triesLeftFor(b), 2);
  assert.deepEqual(r.stats, g.stats);
});

test('restore rejects data that does not fit', () => {
  const g = make({ maxTries: 3 });
  const good = JSON.parse(JSON.stringify(g.toJSON()));
  const bad = (patch) => restoreFlagMatch(europe, { ...good, ...patch }, { maxTries: 3 });
  assert.ok(bad({}));
  assert.equal(bad({ order: [] }), null);
  assert.equal(bad({ order: ['ZZZ'] }), null);
  assert.equal(bad({ order: [good.order[0], good.order[0]] }), null);
  assert.equal(bad({ log: [[good.order[0], 'found', 0]] }), null);
  assert.equal(bad({ log: [[good.order[0], 'won', 1]] }), null);
  assert.equal(bad({ misses: { [good.order[0]]: 3 } }), null); // all tries used but still pending
  assert.equal(bad({ misses: { ZZZ: 1 } }), null);
  assert.equal(bad({ selected: 'ZZZ' }), null);
  assert.equal(bad({ log: [[good.order[0], 'found', 1]], selected: good.order[0] }), null); // selected but resolved
  assert.equal(restoreFlagMatch(europe, null), null);
  assert.equal(restoreFlagMatch(all.slice(0, 3), good), null); // ids not in these countries
});

test('wrong-drop distance uses the real borders by default', () => {
  const g = createFlagMatch(europe, { rng: mulberry32(1) });
  const a = g.tray()[0];
  const r = g.drop(a, otherThan(g, a), [2.35, 48.86]); // Paris
  assert.equal(r.type, 'wrong');
  assert.ok(Number.isFinite(r.km) && r.km >= 0);
});
