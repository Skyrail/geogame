import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFindCountry } from '../js/modes/find-country.js';
import { mulberry32 } from '../js/rng.js';

const { countries } = JSON.parse(readFileSync(new URL('../data/countries.json', import.meta.url)));
const make = (seed = 42, extra = {}) => createFindCountry(countries, { rng: mulberry32(seed), distanceFn: () => 123.4, ...extra });
const wrongId = (game) => countries.find((c) => c.id !== game.current.id).id;

function collectOrder(seed) {
  const g = make(seed);
  const ids = [];
  while (!g.isComplete()) { ids.push(g.current.id); g.click(g.current.id, [0, 0]); }
  return ids;
}

test('same seed → same order; every country appears exactly once', () => {
  const a = collectOrder(42), b = collectOrder(42), c = collectOrder(7);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.equal(a.length, 198);
  assert.equal(new Set(a).size, 198);
});

test('starts asking with 3 tries and no hint', () => {
  const g = make();
  assert.equal(g.phase, 'asking');
  assert.equal(g.triesLeft, 3);
  assert.equal(g.hint, null);
  assert.deepEqual(g.stats, { found: 0, missed: 0, total: 198, remaining: 198 });
});

test('a correct click counts and auto-advances', () => {
  const g = make();
  const first = g.current.id;
  assert.deepEqual(g.click(first, [0, 0]), { type: 'correct', id: first });
  assert.equal(g.stats.found, 1);
  assert.notEqual(g.current.id, first);
  assert.equal(g.phase, 'asking');
  assert.equal(g.triesLeft, 3);
});

test('ignored: null id, wrong phase, already found or missed country', () => {
  const g = make();
  const before = JSON.stringify(g.stats);
  assert.equal(g.click(null, [0, 0]).type, 'ignored');
  assert.equal(g.next().type, 'ignored');
  const first = g.current.id;
  g.click(first, [0, 0]);                                  // found
  const second = g.current.id;
  assert.equal(g.click(first, [0, 0]).type, 'ignored');    // already green: no try spent
  assert.equal(g.triesLeft, 3);
  g.skip();                                                // revealed: second is now missed
  assert.equal(g.click(wrongId(g), [0, 0]).type, 'ignored'); // wrong phase
  assert.equal(g.skip().type, 'ignored');
  g.next();
  assert.equal(g.click(second, [0, 0]).type, 'ignored');   // already amber
  assert.equal(g.triesLeft, 3);
  assert.notEqual(JSON.stringify(g.stats), before);
});

test('wrong click: km from the injected distanceFn, tries drop, 2nd miss gives the subregion hint', () => {
  const calls = [];
  const g = make(1, { distanceFn: (p, polys) => { calls.push([p, polys]); return 250; } });
  const target = g.current;
  const w1 = wrongId(g);
  assert.deepEqual(g.click(w1, [5, 6]), { type: 'wrong', id: w1, km: 250, triesLeft: 2, hint: null });
  assert.equal(g.hint, null);
  const r2 = g.click(w1, [5, 6]);                          // same wrong country costs a try again
  assert.equal(r2.triesLeft, 1);
  assert.equal(r2.hint, target.subregion);
  assert.equal(g.hint, target.subregion);
  assert.deepEqual(calls[0], [[5, 6], target.polygons]);
  assert.equal(g.phase, 'asking');
});

test('km is null when lonLat is null', () => {
  const g = make();
  assert.equal(g.click(wrongId(g), null).km, null);
});

test('3rd miss reveals and counts as missed; next advances and resets', () => {
  const g = make();
  const target = g.current.id;
  const w = wrongId(g);
  g.click(w, [0, 0]); g.click(w, [0, 0]);
  const r = g.click(w, [0, 0]);
  assert.equal(r.triesLeft, 0);
  assert.equal(r.revealed, true);
  assert.equal(r.targetId, target);
  assert.equal(g.phase, 'revealed');
  assert.equal(g.current.id, target);
  assert.equal(g.stats.missed, 1);
  const n = g.next();
  assert.equal(n.type, 'next');
  assert.equal(g.phase, 'asking');
  assert.notEqual(g.current.id, target);
  assert.equal(g.triesLeft, 3);
  assert.equal(g.hint, null);
});

test('skip counts as missed and reveals', () => {
  const g = make();
  const id = g.current.id;
  assert.deepEqual(g.skip(), { type: 'revealed', id, reason: 'skipped' });
  assert.equal(g.phase, 'revealed');
  assert.equal(g.stats.missed, 1);
  assert.equal(g.stats.remaining, 197);
});

test('a full mixed run reaches complete with found + missed = 198', () => {
  const g = make(3);
  let i = 0;
  while (!g.isComplete()) {
    const k = i++ % 3;
    if (k === 0) g.click(g.current.id, [0, 0]);
    else if (k === 1) g.skip();
    else { const w = wrongId(g); g.click(w, [0, 0]); g.click(w, [0, 0]); g.click(w, [0, 0]); }
    if (g.phase === 'revealed') g.next();
  }
  assert.equal(g.phase, 'complete');
  assert.equal(g.current, null);
  const s = g.stats;
  assert.equal(s.found + s.missed, 198);
  assert.equal(s.remaining, 0);
  assert.ok(s.found > 0 && s.missed > 0);
  assert.equal(g.click('FRA', [0, 0]).type, 'ignored');
});

test('maxTries: 1 reveals on the first miss with no hint', () => {
  const g = make(5, { maxTries: 1 });
  assert.equal(g.maxTries, 1);
  assert.equal(g.triesLeft, 1);
  const r = g.click(wrongId(g), [0, 0]);
  assert.equal(r.hint, null);
  assert.equal(r.revealed, true);
  assert.equal(g.hint, null);
  assert.equal(g.phase, 'revealed');
});

test('maxTries: 5 gives the hint after the 4th miss and reveals after the 5th', () => {
  const g = make(5, { maxTries: 5 });
  const target = g.current;
  const w = wrongId(g);
  for (let i = 1; i <= 3; i++) assert.equal(g.click(w, [0, 0]).hint, null);
  const r4 = g.click(w, [0, 0]);
  assert.equal(r4.hint, target.subregion);
  assert.equal(r4.triesLeft, 1);
  assert.equal(g.phase, 'asking');
  const r5 = g.click(w, [0, 0]);
  assert.equal(r5.revealed, true);
  assert.equal(g.phase, 'revealed');
});

test('default maxTries is DEFAULT_MAX_TRIES (3)', async () => {
  const { DEFAULT_MAX_TRIES } = await import('../js/modes/find-country.js');
  assert.equal(DEFAULT_MAX_TRIES, 3);
  assert.equal(make().maxTries, 3);
});
