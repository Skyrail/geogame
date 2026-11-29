import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundTrip } from './helpers/util.mjs';
import { createNameCountry, restoreNameCountry } from '../js/modes/name-country.js';
import { createFindCountry } from '../js/modes/find-country.js';
import { nearestCountries } from '../js/geo/nearby.js';
import { mulberry32 } from '../js/rng.js';
import { restorePool } from '../js/regions.js';
import { countries as all, capitals } from './helpers/data.mjs';

const byId = (id) => all.find((c) => c.id === id);

// Fast stand-ins so most tests don't depend on geometry.
const nearestFn = (t, pool, n) => pool.filter((c) => c.id !== t.id).slice(0, n);
const distanceFn = () => 123;
const make = (level, opts = {}) => createNameCountry(opts.pool ?? all, {
  rng: mulberry32(opts.seed ?? 1), level, all, nearestFn, distanceFn, maxTries: 3, ...opts, pool: undefined,
});
const wrongOther = (g) => all.find((c) => c.id !== g.current.id && !g.tried.includes(c.id) && (!g.choices || g.choices.some((x) => x.id === c.id))).id;

test('a full game at each level plays to complete', () => {
  for (const level of ['easy', 'medium', 'hard']) {
    const g = make(level, { limit: 6 });
    while (!g.isComplete()) {
      const t = g.current;
      const r = level === 'hard' ? g.guessText(t.name) : g.pick(t.id);
      assert.equal(r.type, 'correct', level);
    }
    assert.deepEqual(g.stats, { found: 6, missed: 0, total: 6, remaining: 0, firstTry: 6 });
  }
});

test('wrong guesses cost tries and reveal on the last one', () => {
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

test('Medium and Easy: repeating a wrong pick is ignored and free', () => {
  for (const level of ['easy', 'medium']) {
    const g = make(level);
    const w = wrongOther(g);
    g.pick(w);
    assert.equal(g.pick(w).type, 'ignored');
    assert.equal(g.triesLeft, 2);
  }
});

test('Easy rejects an id not in choices; Medium accepts any real country', () => {
  const easy = make('easy');
  const outside = all.find((c) => !easy.choices.some((x) => x.id === c.id) && c.id !== easy.current.id).id;
  assert.equal(easy.pick(outside).type, 'ignored');
  assert.equal(easy.triesLeft, 3);
  const medium = make('medium');
  assert.equal(medium.pick(wrongOther(medium)).type, 'wrong');
  assert.equal(medium.pick('XXX').type, 'ignored');
  assert.equal(medium.guessText('France').type, 'ignored');
  assert.equal(medium.choices, null);
});

test('Hard: wrong, repeat, unknown and ambiguous', () => {
  const g = make('hard');
  const t = g.current;
  const other = all.find((c) => c.id !== t.id && !['COG', 'COD', 'KOR', 'PRK'].includes(c.id));
  let r = g.guessText(other.name);
  assert.equal(r.type, 'wrong');
  assert.equal(r.id, other.id);
  assert.equal(g.triesLeft, 2);
  r = g.guessText(other.name.toUpperCase());
  assert.equal(r.type, 'repeat');
  assert.equal(g.triesLeft, 2);
  assert.equal(g.guessText('Atlantis').type, 'unknown');
  r = g.guessText('Congo');
  if (t.id !== 'COG' && t.id !== 'COD') {
    assert.equal(r.type, 'ambiguous');
    assert.deepEqual([...r.ids].sort(), ['COD', 'COG']);
  }
  assert.equal(g.triesLeft, 2);
  assert.equal(g.pick(other.id).type, 'ignored');
  assert.equal(g.guessText(t.name).type, 'correct');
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

test('Easy choices: the target plus 3 of the 6 nearest, same for the same seed', () => {
  const opts = { limit: 5, nearestFn: nearestCountries };
  const a = make('easy', opts), b = make('easy', opts);
  while (!a.isComplete()) {
    const t = a.current;
    assert.deepEqual(a.choices, b.choices);
    assert.equal(a.choices.length, 4);
    assert.ok(a.choices.some((c) => c.id === t.id));
    const near = nearestCountries(t, all, 6).map((c) => c.id);
    const others = a.choices.filter((c) => c.id !== t.id);
    assert.ok(others.every((c) => near.includes(c.id)), `${t.id}: ${others.map((c) => c.id)} vs ${near}`);
    a.pick(t.id); b.pick(t.id);
  }
});

test('a small pool gives fewer buttons', () => {
  const pool = ['FRA', 'ESP', 'PRT'].map(byId);
  const g = createNameCountry(pool, { rng: mulberry32(3), level: 'easy', all, nearestFn: nearestCountries, distanceFn });
  assert.equal(g.choices.length, 3);
});

test('toJSON / restore round trip keeps tried and choices', () => {
  const g = make('easy', { limit: 5 });
  g.pick(g.current.id);
  g.pick(wrongOther(g));
  const data = roundTrip(g.toJSON());
  assert.equal(data.tried.length, 1);
  assert.equal(data.choices.length, 4);
  const r = restoreNameCountry(all, data, { level: 'easy', all, nearestFn, distanceFn, maxTries: 3 });
  assert.deepEqual(r.toJSON(), g.toJSON());
  assert.deepEqual(r.choices, g.choices);
  assert.deepEqual(r.tried, g.tried);
});

test('restore rejects bad data, and makes new choices if they are bad', () => {
  const g = make('easy', { limit: 5 });
  g.pick(wrongOther(g));
  const data = g.toJSON();
  const opts = { level: 'easy', all, nearestFn, distanceFn, maxTries: 3 };
  assert.equal(restoreNameCountry(all, { ...data, tried: [] }, opts), null);                  // tried must match misses
  assert.equal(restoreNameCountry(all, { ...data, tried: [data.order[0]] }, opts), null);     // can't include the target
  assert.equal(restoreNameCountry(all, { ...data, tried: ['XXX'] }, opts), null);
  const { tried, ...noTried } = data;
  assert.equal(restoreNameCountry(all, noTried, opts), null);
  const fixed = restoreNameCountry(all, { ...data, choices: ['FRA', 'FRA'] }, opts);
  assert.equal(fixed.choices.length, 4);
  assert.ok(fixed.choices.some((c) => c.id === fixed.current.id));
  assert.equal(restoreNameCountry(all, { ...data, choices: undefined }, opts).choices.length, 4);
});

test('a Find save is not a Name save', () => {
  const f = createFindCountry(all, { rng: mulberry32(1) });
  assert.equal(restoreNameCountry(all, f.toJSON(), { level: 'medium', all }), null);
});

test('limit: 10 gives 10 countries', () => {
  assert.equal(make('hard', { limit: 10 }).stats.total, 10);
});


test('a game restored over the region pool only offers in-region Easy choices (Continue)', () => {
  const region = all.filter((c) => c.subregion === 'Western Africa');
  const ids = new Set(region.map((c) => c.id));
  const g0 = createNameCountry(region, { rng: mulberry32(3), level: 'easy', all, maxTries: 3 });
  g0.pick(wrongOther(g0));
  const saved = roundTrip(g0);
  const g = restoreNameCountry(restorePool(all, 'western-africa', saved.order), saved, { level: 'easy', all, maxTries: 3, rng: mulberry32(9) });
  for (let i = 0; i < 4 && !g.isComplete(); i++) {
    assert.ok(g.choices.every((c) => ids.has(c.id)), `choices at question ${i}`);
    g.pick(g.current.id);
  }
});

test('review (only): a 1-country Easy Name game still offers 4 choices from the pool', () => {
  const region = all.filter((c) => c.subregion === 'Western Africa');
  const g = createNameCountry(region, { rng: mulberry32(2), level: 'easy', all, only: [region[3].id], maxTries: 3 });
  assert.equal(g.stats.total, 1);
  assert.equal(g.current.id, region[3].id);
  assert.equal(g.choices.length, 4);
  const ids = new Set(region.map((c) => c.id));
  assert.ok(g.choices.every((c) => ids.has(c.id)));
});

// --- Name the capital: the same game with an answer-name source ---
const { capitalEntries, capitalName } = await import('../js/capitals.js');
const answer = { nameOf: (c) => capitalName(capitals, c.id), list: capitalEntries(capitals, all), table: {} };
const makeCap = (level, opts = {}) => make(level, { answer, ...opts });

test('capital game: a full game at each level plays to complete with the capitals as answers', () => {
  for (const level of ['easy', 'medium', 'hard']) {
    const g = makeCap(level, { limit: 8 });
    while (!g.isComplete()) {
      const t = g.current;
      const r = level === 'hard' ? g.guessText(capitalName(capitals, t.id)) : g.pick(t.id);
      assert.equal(r.type, 'correct', level);
    }
    assert.deepEqual(g.stats, { found: 8, missed: 0, total: 8, remaining: 0, firstTry: 8 });
  }
});

test('capital game: Easy choices carry capital names; the country game still carries country names', () => {
  const g = makeCap('easy');
  assert.equal(g.choices.length, 4);
  for (const c of g.choices) assert.equal(c.name, capitalName(capitals, c.id));
  assert.deepEqual(make('easy').choices.map((c) => c.name), make('easy').choices.map((c) => byId(c.id).name));
});

test('capital game: Hard takes the primary, an also name and a typo; unknown costs nothing; a repeat is free', () => {
  const g = makeCap('hard', { limit: 40 });
  const country = g.current;
  const name = capitalName(capitals, country.id);
  assert.equal(g.guessText('Atlantis').type, 'unknown');
  assert.equal(g.triesLeft, 3);
  const other = all.find((c) => c.id !== country.id && capitalName(capitals, c.id) && !capitals[c.id].also.length);
  let r = g.guessText(capitalName(capitals, other.id));
  assert.equal(r.type, 'wrong');
  assert.equal(r.id, other.id); // the guessed country, so the shell can flash it and say whose capital it is
  assert.equal(g.guessText(capitalName(capitals, other.id).toUpperCase()).type, 'repeat');
  assert.equal(g.triesLeft, 2);
  assert.equal(g.guessText(name.slice(0, -1) + (name.endsWith('a') ? 'e' : 'a')).type, name.length < 5 ? 'wrong' : 'correct'); // one typo, longer names only
});

test('capital game: the last-try hint starts with the capital\'s first letter', () => {
  const g = makeCap('medium');
  const first = capitalName(capitals, g.current.id)[0].toUpperCase();
  g.pick(wrongOther(g));
  const r = g.pick(wrongOther(g));
  assert.equal(r.hint, `Starts with ${first}`);
});

test('capital game: Jerusalem is right for Israel and for Palestine; for another country it is a wrong guess at one of them', () => {
  for (const id of ['ISR', 'PSX']) {
    const g = makeCap('hard', { only: [id], pool: all });
    assert.equal(g.current.id, id);
    assert.equal(g.guessText('Jerusalem').type, 'correct', id);
  }
  const g = makeCap('hard', { only: ['JOR'], pool: all });
  const r = g.guessText('Jerusalem');
  assert.equal(r.type, 'wrong');
  assert.ok(['ISR', 'PSX'].includes(r.id));
});

test('capital game: an also name (Cape Town for South Africa) is correct', () => {
  const g = makeCap('hard', { only: ['ZAF'], pool: all });
  assert.equal(g.guessText('cape town').type, 'correct');
});

test('capital game saves and restores like Name', () => {
  const g = makeCap('easy', { limit: 5 });
  g.pick(wrongOther(g));
  const json = roundTrip(g.toJSON());
  const back = restoreNameCountry(all, json, { level: 'easy', all, nearestFn, distanceFn, answer, maxTries: 3 });
  assert.deepEqual(back.tried, g.tried);
  assert.deepEqual(back.choices, g.choices);
  assert.equal(back.current.id, g.current.id);
});

// --- M21: any order (the player selects the country to name)
const ao = (level, opts = {}) => make(level, { anyOrder: true, limit: 6, ...opts });
const ids = (g) => g.toJSON().order;
const wrongFor = (g, id) => ids(g).find((x) => x !== id && !g.tried.includes(x) && !g.results.some((r) => r.id === x) && (!g.choices || g.choices.some((c) => c.id === x)));

test('any order: nothing is selected at the start; answers are ignored until a country is selected', () => {
  for (const level of ['easy', 'medium', 'hard']) {
    const g = ao(level);
    assert.equal(g.anyOrder, true);
    assert.equal(g.current, null);
    assert.equal(g.selected, null);
    assert.equal(g.choices, null);
    assert.equal(g.phase, 'asking');
    assert.equal(g.pick('FRA').type, 'ignored');
    assert.equal(g.guessText('France').type, 'ignored');
    assert.equal(g.skip().type, 'ignored'); // Skip needs a selection
    assert.deepEqual(g.stats, { found: 0, missed: 0, total: 6, remaining: 6, firstTry: 0 });
  }
});

test('any order: the same seed gives the same game; the Off path is a different, untouched game', () => {
  assert.deepEqual(ids(ao('medium')), ids(ao('medium')));
  const off = make('medium', { limit: 6 });
  assert.equal(off.anyOrder, undefined);
  assert.ok(off.current);
  assert.equal(off.toJSON().index, 0);
});

test('any order: select, answer correctly in any order; the log follows the order played', () => {
  const g = ao('medium');
  const order = ids(g);
  const [a, b] = [order[4], order[1]];
  assert.deepEqual(g.select(a), { type: 'selected', id: a });
  assert.equal(g.current.id, a);
  assert.equal(g.pick(a).type, 'correct');
  assert.equal(g.current, null);
  assert.equal(g.select(a).type, 'ignored'); // done
  assert.equal(g.select('ZZZ').type, 'ignored');
  g.select(b);
  assert.equal(g.guessText ? g.pick(b).type : '', 'correct');
  assert.deepEqual(g.results.map((r) => r.id), [a, b]);
});

test('any order: switching is free and each country keeps its own tries and wrong guesses', () => {
  const g = ao('medium');
  const [a, b] = ids(g);
  g.select(a);
  const w1 = wrongFor(g, a);
  assert.equal(g.pick(w1).triesLeft, 2);
  g.select(b);
  assert.equal(g.triesLeft, 3);
  assert.deepEqual(g.tried, []);
  const w2 = wrongFor(g, b);
  g.pick(w2);
  g.select(a);
  assert.equal(g.triesLeft, 2);
  assert.deepEqual(g.tried, [w1]);
  assert.equal(g.pick(w1).type, 'ignored'); // already tried for this country
  assert.equal(g.misses, 1);
});

test('any order: out of tries resolves the country at once, clears the selection, and the guesses go with it', () => {
  const g = ao('medium', { maxTries: 2 });
  const a = ids(g)[2];
  g.select(a);
  assert.equal(g.pick(wrongFor(g, a)).hint, 'Starts with ' + g.current.name[0].toUpperCase());
  const r = g.pick(wrongFor(g, a));
  assert.equal(r.revealed, true);
  assert.equal(r.targetId, a);
  assert.equal(g.current, null);
  assert.deepEqual(g.tried, []);
  assert.deepEqual(g.results, [{ id: a, outcome: 'missed', tries: 2 }]);
  assert.equal(g.stats.missed, 1);
});

test('any order: Skip gives up the selected country, revealed as missed', () => {
  const g = ao('easy');
  const a = ids(g)[0];
  g.select(a);
  assert.deepEqual(g.skip(), { type: 'revealed', id: a, reason: 'skipped' });
  assert.equal(g.current, null);
  assert.equal(g.results[0].outcome, 'missed');
});

test('any order, Medium: the list shrinks to the countries still to do', () => {
  const g = ao('medium');
  const order = ids(g);
  assert.deepEqual(g.remaining.map((c) => c.id), order);
  g.select(order[3]);
  g.pick(order[3]);
  g.select(order[0]);
  g.skip();
  assert.deepEqual(g.remaining.map((c) => c.id).sort(), [order[1], order[2], order[4], order[5]].sort());
  g.select(order[1]);
  assert.equal(g.pick(order[3]).type, 'ignored'); // done: no longer in the list
  assert.equal(g.pick('ZZZ').type, 'ignored');
  assert.equal(g.pick(all.find((c) => !order.includes(c.id)).id).type, 'ignored'); // not in the game
});

test('any order, Easy: choices are the answer plus up to 3 still to do, and shrink as countries are done', () => {
  const g = ao('easy');
  const order = ids(g);
  g.select(order[0]);
  const first = g.choices.map((c) => c.id);
  assert.equal(first.length, 4);
  assert.ok(first.includes(order[0]));
  assert.ok(first.every((id) => order.includes(id))); // only countries in the game, all still to do
  // Do the others it offered, then come back: they are gone, the answer stays.
  for (const id of first.filter((x) => x !== order[0])) { g.select(id); g.pick(id); }
  g.select(order[0]);
  assert.deepEqual(g.choices.map((c) => c.id), [order[0]]);
});

test('any order, Easy: a country keeps its choices when you come back to it', () => {
  const g = ao('easy');
  const [a, b] = ids(g);
  g.select(a);
  const before = g.choices.map((c) => c.id);
  g.select(b);
  g.select(a);
  assert.deepEqual(g.choices.map((c) => c.id), before);
});

test('any order, Easy: the last country has one button; a wrong pick must be one of the buttons', () => {
  const g = ao('easy', { limit: 2 });
  const [a, b] = ids(g);
  g.select(a);
  g.pick(a);
  g.select(b);
  assert.deepEqual(g.choices.map((c) => c.id), [b]);
  assert.equal(g.pick('FRA' === b ? 'DEU' : 'FRA').type, 'ignored');
  assert.equal(g.pick(b).type, 'correct');
  assert.equal(g.isComplete(), true);
});

test('any order, Hard: typing a country that is already done says so and costs nothing', () => {
  const g = ao('hard');
  const [a, b] = ids(g);
  g.select(a);
  assert.equal(g.guessText(byId(a).name).type, 'correct');
  g.select(b);
  const r = g.guessText(byId(a).name);
  assert.equal(r.type, 'already');
  assert.equal(r.id, a);
  assert.equal(g.misses, 0);
  assert.equal(g.guessText('Nowhereland').type, 'unknown');
  assert.equal(g.misses, 0);
  const w = wrongFor(g, b);
  assert.equal(g.guessText(byId(w).name).type, 'wrong');
  assert.equal(g.guessText(byId(w).name).type, 'repeat');
  assert.equal(g.misses, 1);
});

test('any order: the game completes when every country is found or revealed; endEarly counts the rest as not reached', () => {
  const g = ao('medium');
  const order = ids(g);
  for (const id of order.slice(0, 3)) { g.select(id); g.pick(id); }
  assert.equal(g.isComplete(), false);
  const r = g.endEarly();
  assert.equal(r.unreached.length, 3);
  assert.equal(g.endedEarly, true);
  assert.equal(g.isComplete(), true);
  assert.deepEqual(g.results.slice(3).map((x) => x.outcome), ['unreached', 'unreached', 'unreached']);
  const h = ao('hard', { limit: 2 });
  h.select(ids(h)[1]); h.skip();
  h.select(ids(h)[0]); h.guessText(byId(ids(h)[0]).name);
  assert.equal(h.isComplete(), true);
  assert.equal(h.phase, 'complete');
});

test('any order: save and restore mid-country keeps the selection, tries, guesses and Easy choices', () => {
  for (const level of ['easy', 'medium', 'hard']) {
    const g = ao(level);
    const [a, b, c] = ids(g);
    g.select(a); (level === 'hard' ? g.guessText(byId(a).name) : g.pick(a));
    g.select(b);
    const w = wrongFor(g, b);
    level === 'hard' ? g.guessText(byId(w).name) : g.pick(w);
    g.select(c);
    g.select(b);
    const data = roundTrip(g.toJSON());
    const back = restoreNameCountry(all, data, { rng: mulberry32(9), level, all, nearestFn, distanceFn, maxTries: 3, anyOrder: true });
    assert.ok(back, level);
    assert.equal(back.current.id, b);
    assert.equal(back.triesLeft, 2);
    assert.deepEqual(back.tried, [w]);
    assert.deepEqual(back.choices?.map((x) => x.id), g.choices?.map((x) => x.id));
    assert.deepEqual(back.toJSON(), g.toJSON());
    back.select(c);
    assert.equal(back.triesLeft, 3);
    assert.deepEqual(back.results, g.results);
  }
});

test('any order: restore refuses data that does not fit, and an in-order save', () => {
  const g = ao('medium');
  const [a] = ids(g);
  g.select(a);
  g.pick(wrongFor(g, a));
  const good = g.toJSON();
  const opts = { level: 'medium', all, nearestFn, distanceFn, maxTries: 3, anyOrder: true };
  assert.ok(restoreNameCountry(all, roundTrip(good), opts));
  assert.equal(restoreNameCountry(all, { ...good, tried: {} }, opts), null);                    // misses without guesses
  assert.equal(restoreNameCountry(all, { ...good, tried: { [a]: [a] } }, opts), null);           // guessed itself
  assert.equal(restoreNameCountry(all, { ...good, tried: { [a]: ['ZZZ'] } }, opts), null);
  assert.equal(restoreNameCountry(all, { ...good, tried: 'x' }, opts), null);
  assert.equal(restoreNameCountry(all, { ...good, selected: 'ZZZ' }, opts), null);
  const inOrder = make('medium', { limit: 6 }).toJSON();
  assert.equal(restoreNameCountry(all, inOrder, opts), null);            // a game-picks save is not an any-order one
  assert.equal(restoreNameCountry(all, good, { ...opts, anyOrder: false }), null);
});

test('any order: a bad Easy choices entry is drawn again on select', () => {
  const g = ao('easy');
  const [a] = ids(g);
  g.select(a);
  const data = roundTrip(g.toJSON());
  data.choices[a] = ['ZZZ'];
  const back = restoreNameCountry(all, data, { level: 'easy', all, nearestFn, distanceFn, maxTries: 3, anyOrder: true, rng: mulberry32(2) });
  assert.ok(back);
  back.select(a);
  assert.ok(back.choices.some((c) => c.id === a));
  assert.ok(back.choices.length >= 1 && back.choices.length <= 4);
});

test('any order: a review game plays just those countries', () => {
  const g = ao('medium', { limit: undefined, only: ['FRA', 'DEU', 'ITA'] });
  assert.equal(g.stats.total, 3);
  assert.deepEqual(ids(g).sort(), ['DEU', 'FRA', 'ITA']);
});
