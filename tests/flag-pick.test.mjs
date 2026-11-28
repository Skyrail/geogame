import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFlagPick, restoreFlagPick, CHOICE_COUNT } from '../js/modes/flag-pick.js';
import { createNameCountry } from '../js/modes/name-country.js';
import { nearestCountries } from '../js/geo/nearby.js';
import { similarFlags } from '../js/flags.js';
import { mulberry32 } from '../js/rng.js';

const { countries: all } = JSON.parse(readFileSync(new URL('../data/countries.json', import.meta.url), 'utf8'));
const byId = (id) => all.find((c) => c.id === id);

// Fast stand-ins so most tests don't depend on geometry.
const nearestFn = (t, pool, n) => pool.filter((c) => c.id !== t.id).slice(0, n);
const distanceFn = () => 123;
const make = (level, opts = {}) => createFlagPick(opts.pool ?? all, {
  rng: mulberry32(opts.seed ?? 1), level, all, nearestFn, distanceFn, maxTries: 3, ...opts, pool: undefined,
});
const ids = (g) => g.choices.map((c) => c.id);
const wrongOther = (g) => ids(g).find((id) => id !== g.current.id && !g.tried.includes(id));

test('a full game at each level plays to complete', () => {
  for (const level of ['easy', 'medium', 'hard']) {
    const g = make(level, { limit: 6 });
    while (!g.isComplete()) assert.equal(g.pick(g.current.id).type, 'correct', level);
    assert.deepEqual(g.stats, { found: 6, missed: 0, total: 6, remaining: 0, firstTry: 6 });
  }
});

test('choices: right size, contain the target, unique, from all', () => {
  for (const level of ['easy', 'medium', 'hard']) {
    const g = make(level, { limit: 10 });
    while (!g.isComplete()) {
      const list = ids(g);
      assert.equal(list.length, CHOICE_COUNT[level], level);
      assert.ok(list.includes(g.current.id), level);
      assert.equal(new Set(list).size, list.length, level);
      assert.ok(list.every((id) => byId(id)), level);
      g.pick(g.current.id);
    }
  }
});

test('Easy: the other 3 come from the 6 nearest', () => {
  const g = make('easy', { limit: 5, nearestFn: nearestCountries });
  while (!g.isComplete()) {
    const t = g.current;
    const near = nearestCountries(t, all, 6).map((c) => c.id);
    for (const id of ids(g)) if (id !== t.id) assert.ok(near.includes(id), `${t.id}: ${id}`);
    g.pick(t.id);
  }
});

test('Medium and Hard use look-alikes first, then top up from all', () => {
  const pool = ['ROU', 'FRA'].map(byId);
  const table = { ROU: ['TCD', 'AND', 'MCO', 'POL', 'IDN'] };
  const similarFn = (id, n) => similarFlags(id, n, table);
  // Find a seed where Romania comes up first.
  let g;
  for (let seed = 1; seed < 50; seed++) {
    g = make('medium', { pool, seed, similarFn });
    if (g.current.id === 'ROU') break;
  }
  assert.equal(g.current.id, 'ROU');
  const med = ids(g).filter((id) => id !== 'ROU');
  assert.equal(med.length, 3);
  assert.ok(med.every((id) => table.ROU.includes(id)), med.join());
  let h;
  for (let seed = 1; seed < 50; seed++) {
    h = make('hard', { pool, seed, similarFn });
    if (h.current.id === 'ROU') break;
  }
  const hard = ids(h).filter((id) => id !== 'ROU');
  assert.equal(hard.length, 7);
  assert.equal(hard.filter((id) => table.ROU.includes(id)).length, 4);
  assert.equal(hard.filter((id) => !table.ROU.includes(id)).length, 3);   // the top-up
  assert.ok(hard.every((id) => byId(id)));
});

test('with no look-alikes the whole set is random from all', () => {
  const g = make('hard', { similarFn: () => [] });
  assert.equal(g.choices.length, 8);
  assert.ok(ids(g).includes(g.current.id));
});

test('look-alikes outside `all` and the target itself are ignored', () => {
  const g = make('medium', { similarFn: (id) => [id, 'XXX', 'XXY'] });
  assert.equal(g.choices.length, 4);
  assert.ok(ids(g).every((id) => byId(id)));
  assert.equal(new Set(ids(g)).size, 4);
});

test('same seed and settings → same choices; another seed differs', () => {
  const a = make('hard', { limit: 4, seed: 7 }), b = make('hard', { limit: 4, seed: 7 }), c = make('hard', { limit: 4, seed: 8 });
  while (!a.isComplete()) {
    assert.deepEqual(a.choices, b.choices);
    a.pick(a.current.id); b.pick(b.current.id);
  }
  assert.notDeepEqual(ids(make('hard', { seed: 7 })), ids(c));
});

test('a tiny pool and tiny `all` give fewer flags', () => {
  const tiny = ['FRA', 'ESP', 'PRT'].map(byId);
  const g = createFlagPick(tiny, { rng: mulberry32(3), level: 'hard', all: tiny, nearestFn, distanceFn, similarFn: () => [] });
  assert.equal(g.choices.length, 3);
  const e = createFlagPick(tiny, { rng: mulberry32(3), level: 'easy', all: tiny, nearestFn, distanceFn });
  assert.equal(e.choices.length, 3);
});

test('wrong flags cost tries, record the guess, and reveal on the last one', () => {
  const g = make('medium');
  const t = g.current.id;
  let r = g.pick(wrongOther(g));
  assert.equal(r.type, 'wrong');
  assert.equal(r.km, 123);
  assert.equal(r.triesLeft, 2);
  assert.equal(g.tried.length, 1);
  g.pick(wrongOther(g));
  r = g.pick(wrongOther(g));
  assert.equal(r.revealed, true);
  assert.equal(r.targetId, t);
  assert.equal(g.phase, 'revealed');
  assert.deepEqual(g.results, [{ id: t, outcome: 'missed', tries: 3 }]);
  assert.equal(g.pick(t).type, 'ignored');
  assert.equal(g.next().type, 'next');
  assert.deepEqual(g.tried, []);
});

test('ignored picks: tried, not shown, empty, and after reveal; none costs a try', () => {
  const g = make('medium');
  const w = wrongOther(g);
  g.pick(w);
  assert.equal(g.pick(w).type, 'ignored');
  const hidden = all.map((c) => c.id).find((id) => !ids(g).includes(id));
  assert.equal(g.pick(hidden).type, 'ignored');
  assert.equal(g.pick('').type, 'ignored');
  assert.equal(g.pick(undefined).type, 'ignored');
  assert.equal(g.triesLeft, 2);
});

test('the real distance function is used by default', () => {
  const g = createFlagPick(all, { rng: mulberry32(1), level: 'easy', all, nearestFn: nearestCountries, maxTries: 3 });
  const r = g.pick(wrongOther(g));
  assert.equal(r.type, 'wrong');
  assert.ok(Number.isFinite(r.km) && r.km >= 0);
});

test('hint: last try only, never with 1 try', () => {
  const g = make('medium');
  assert.equal(g.hint, null);
  g.pick(wrongOther(g));
  assert.equal(g.hint, null);
  const r = g.pick(wrongOther(g));
  assert.equal(r.hint, `Starts with ${g.current.name[0]}`);
  assert.match(g.hint, /^Starts with [A-Z]$/);
  const one = make('medium', { maxTries: 1 });
  const r1 = one.pick(wrongOther(one));
  assert.equal(r1.hint, null);
  assert.equal(one.hint, null);
});

test('skip, next and endEarly behave as in Name', () => {
  const g = make('medium', { limit: 3 });
  const first = g.current.id;
  assert.deepEqual(g.skip(), { type: 'revealed', id: first, reason: 'skipped' });
  assert.equal(g.skip().type, 'ignored');
  assert.equal(g.pick(g.current.id).type, 'ignored');
  assert.equal(g.next().complete, false);
  const out = g.endEarly();
  assert.equal(out.unreached.length, 2);
  assert.ok(g.isComplete() && g.endedEarly);
  assert.deepEqual(g.results.map((r) => r.outcome), ['missed', 'unreached', 'unreached']);
});

test('limit: 10 gives 10 countries', () => {
  assert.equal(make('hard', { limit: 10 }).stats.total, 10);
});

test('toJSON / restore round trip keeps tried and choices, at every level', () => {
  for (const level of ['easy', 'medium', 'hard']) {
    const g = make(level, { limit: 5 });
    g.pick(g.current.id);
    g.pick(wrongOther(g));
    const data = JSON.parse(JSON.stringify(g.toJSON()));
    assert.equal(data.tried.length, 1);
    assert.equal(data.choices.length, CHOICE_COUNT[level]);
    const r = restoreFlagPick(all, data, { level, all, nearestFn, distanceFn, maxTries: 3 });
    assert.deepEqual(r.toJSON(), g.toJSON(), level);
    assert.deepEqual(r.choices, g.choices);
    assert.deepEqual(r.tried, g.tried);
  }
});

test('restore rejects bad data, and makes new choices if they are bad', () => {
  const g = make('hard', { limit: 5 });
  g.pick(wrongOther(g));
  const data = g.toJSON();
  const opts = { level: 'hard', all, nearestFn, distanceFn, maxTries: 3 };
  assert.equal(restoreFlagPick(all, { ...data, tried: [] }, opts), null);                  // tried must match misses
  assert.equal(restoreFlagPick(all, { ...data, tried: [data.order[0]] }, opts), null);     // can't include the target
  assert.equal(restoreFlagPick(all, { ...data, tried: ['XXX'] }, opts), null);
  const { tried, ...noTried } = data;
  assert.equal(restoreFlagPick(all, noTried, opts), null);
  for (const choices of [['FRA', 'FRA'], undefined, data.choices.slice(0, 4), [...data.choices.slice(0, 7), 'XXX'], [...data.choices.slice(0, 7), data.choices[0]]]) {
    const fixed = restoreFlagPick(all, { ...data, choices }, opts);
    assert.equal(fixed.choices.length, 8);
    assert.ok(fixed.choices.some((c) => c.id === fixed.current.id));
    assert.equal(new Set(fixed.choices.map((c) => c.id)).size, 8);
  }
  // A choices list without the target is replaced, but a tried flag outside valid choices doesn't corrupt state.
  const wrongSize = restoreFlagPick(all, { ...data, choices: data.choices.slice(0, 4) }, { ...opts, level: 'medium' });
  assert.equal(wrongSize.choices.length, 4);
});

test('restore: a tried flag that is not among good choices is rejected', () => {
  const g = make('medium', { limit: 5 });
  g.pick(wrongOther(g));
  const data = g.toJSON();
  const opts = { level: 'medium', all, nearestFn, distanceFn, maxTries: 3 };
  const outsider = all.map((c) => c.id).find((id) => !data.choices.includes(id) && id !== data.order[0]);
  assert.equal(restoreFlagPick(all, { ...data, tried: [outsider] }, opts), null);
});

test('Name and Find saves are not Pick-the-flag saves in practice: no choices → new choices are made', () => {
  const n = createNameCountry(all, { rng: mulberry32(1), level: 'hard', all });
  const r = restoreFlagPick(all, n.toJSON(), { level: 'medium', all, nearestFn, distanceFn });
  assert.equal(r.choices.length, 4);
});

test('works with tiny fake countries and a fake similarFn', () => {
  const fake = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].map((id) => ({ id, name: `Land ${id}`, iso2: id }));
  const similarFn = (id) => (id === 'A' ? ['B', 'C'] : []);
  const g = createFlagPick(fake, { rng: mulberry32(2), level: 'medium', all: fake, nearestFn, similarFn, distanceFn: () => 1 });
  assert.equal(g.choices.length, 4);
  while (!g.isComplete()) {
    const list = ids(g);
    if (g.current.id === 'A') assert.ok(list.includes('B') && list.includes('C'));
    g.pick(g.current.id);
  }
  assert.equal(g.stats.found, 10);
});
