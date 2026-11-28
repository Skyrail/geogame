import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFindCountry, restoreFindCountry } from '../js/modes/find-country.js';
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
  assert.deepEqual(g.stats, { found: 0, missed: 0, total: 198, remaining: 198, firstTry: 0 });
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

// --- results log, endEarly, toJSON / restore ---

const snapshot = (g) => ({ current: g.current?.id ?? null, triesLeft: g.triesLeft, hint: g.hint, stats: g.stats, results: g.results, phase: g.phase });

function playToEnd(g) {
  let i = 0;
  while (!g.isComplete()) {
    if (i++ % 2) g.click(g.current.id, [0, 0]);
    else { g.skip(); g.next(); }
  }
}

test('toJSON → restore round-trip mid-game (with hint) plays on to complete', () => {
  const g = make(11);
  for (let i = 0; i < 5; i++) g.click(g.current.id, [0, 0]);
  g.skip(); g.next();
  const w = wrongId(g); g.click(w, [0, 0]); g.click(w, [0, 0]); // asking, hint showing
  const r = restoreFindCountry(countries, JSON.parse(JSON.stringify(g.toJSON())), { distanceFn: () => 1 });
  assert.ok(r);
  assert.deepEqual(snapshot(r), snapshot(g));
  assert.ok(r.hint);
  assert.equal(r.click(r.results[0].id, [0, 0]).type, 'ignored'); // already found stays ignored
  playToEnd(r);
  assert.equal(r.phase, 'complete');
  assert.equal(r.results.length, 198);
});

test('round-trip in revealed (after 3 misses, and after skip)', () => {
  for (const how of ['misses', 'skip']) {
    const g = make(12);
    g.click(g.current.id, [0, 0]);
    if (how === 'skip') g.skip();
    else { const w = wrongId(g); g.click(w, [0, 0]); g.click(w, [0, 0]); g.click(w, [0, 0]); }
    assert.equal(g.phase, 'revealed');
    const r = restoreFindCountry(countries, g.toJSON());
    assert.ok(r, how);
    assert.deepEqual(snapshot(r), snapshot(g));
    assert.equal(r.next().type, 'next');
    playToEnd(r);
    assert.equal(r.stats.found + r.stats.missed, 198);
  }
});

test('a 20-country subset order restores with total 20 and plays to complete', () => {
  const order = make(13).toJSON().order.slice(0, 20);
  const r = restoreFindCountry(countries, { order, index: 0, misses: 0, phase: 'asking', log: [] });
  assert.ok(r);
  assert.equal(r.stats.total, 20);
  const outside = countries.find((c) => !order.includes(c.id)).id;
  assert.equal(r.click(outside, [0, 0]).type, 'wrong'); // a country outside the subset is just a wrong click
  playToEnd(r);
  assert.equal(r.phase, 'complete');
  assert.equal(r.stats.found + r.stats.missed, 20);
});

test('restore honours maxTries', () => {
  const r = restoreFindCountry(countries, { order: ['FRA', 'PER'], index: 0, misses: 3, phase: 'asking', log: [] }, { maxTries: 5 });
  assert.equal(r.maxTries, 5);
  assert.equal(r.triesLeft, 2);
});

// --- short mode (limit) ---
function playOut(g) {
  const ids = [];
  while (!g.isComplete()) { ids.push(g.current.id); g.click(g.current.id, [0, 0]); }
  return ids;
}

test('limit 20: 20 unique countries, total 20, plays to complete', () => {
  const g = make(42, { limit: 20 });
  assert.equal(g.stats.total, 20);
  const ids = playOut(g);
  assert.equal(ids.length, 20);
  assert.equal(new Set(ids).size, 20);
  assert.equal(g.phase, 'complete');
  assert.equal(g.stats.found + g.stats.missed, 20);
});

test('a limit-20 game round-trips through toJSON / restoreFindCountry', () => {
  const g = make(42, { limit: 20 });
  for (let i = 0; i < 5; i++) g.click(g.current.id, [0, 0]);
  const r = restoreFindCountry(countries, JSON.parse(JSON.stringify(g.toJSON())), { distanceFn: () => 1 });
  assert.ok(r);
  assert.equal(r.stats.total, 20);
  assert.deepEqual(r.stats, g.stats);
  assert.equal(r.current.id, g.current.id);
  assert.deepEqual(playOut(r).length, 15);
});

test('hints: false keeps the hint null, including on the last try and in the click result', () => {
  const g = make(42, { hints: false });
  g.click(wrongId(g), [0, 0]);
  const r = g.click(wrongId(g), [0, 0]); // second miss = last try of 3
  assert.equal(g.triesLeft, 1);
  assert.equal(g.hint, null);
  assert.equal(r.hint, null);
});

test('hints: false works through restoreFindCountry, and the default is unchanged there', () => {
  const g = make(42);
  g.click(wrongId(g), [0, 0]);
  g.click(wrongId(g), [0, 0]);
  const data = JSON.parse(JSON.stringify(g.toJSON()));
  assert.equal(restoreFindCountry(countries, data, { maxTries: 3, hints: false }).hint, null);
  assert.equal(restoreFindCountry(countries, data, { maxTries: 3 }).hint, g.current.subregion);
});

test('review (only): Find asks just those countries, in a shuffled order, limit ignored', () => {
  const only = ['FRA', 'DEU', 'ITA'];
  const g = make(42, { only, limit: 1 });
  assert.equal(g.stats.total, 3);
  const asked = [];
  while (!g.isComplete()) { asked.push(g.current.id); g.click(g.current.id); }
  assert.deepEqual(asked.sort(), [...only].sort());
});
