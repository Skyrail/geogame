import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createNameCountry, restoreNameCountry } from '../js/modes/name-country.js';
import { createFindCountry } from '../js/modes/find-country.js';
import { nearestCountries } from '../js/geo/nearby.js';
import { mulberry32 } from '../js/rng.js';
import { restorePool } from '../js/regions.js';

const { countries: all } = JSON.parse(readFileSync(new URL('../data/countries.json', import.meta.url), 'utf8'));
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
  const data = JSON.parse(JSON.stringify(g.toJSON()));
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
  const saved = JSON.parse(JSON.stringify(g0));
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
const { capitals } = JSON.parse(readFileSync(new URL('../data/capitals.json', import.meta.url), 'utf8'));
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
  const json = JSON.parse(JSON.stringify(g.toJSON()));
  const back = restoreNameCountry(all, json, { level: 'easy', all, nearestFn, distanceFn, answer, maxTries: 3 });
  assert.deepEqual(back.tried, g.tried);
  assert.deepEqual(back.choices, g.choices);
  assert.equal(back.current.id, g.current.id);
});
