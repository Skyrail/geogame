// "Name the country": pure game logic, three levels. No DOM and no map calls; the shell turns results into colours and text.
//   easy:   pick from 4 buttons (the answer plus 3 of its 6 nearest neighbours in the pool)
//   medium: pick from a list of all countries
//   hard:   type the name
// `countries` is the pool being played (a region, say); `all` is every country (what Hard matches and Medium lists).
// With `anyOrder` (M21) the player picks which country to name next (see buildAnyOrder, built on pick-round.js).
// `answer` (optional) turns it into "Name the capital": { nameOf(country) → the primary answer, list: stand-ins shaped like countries
// (id, name, altNames) for every country's accepted answers, table: extra spellings }. Without it the answer is the country's name.
// Also the helpers Pick the flag shares: Easy's nearby choices, the first-letter hint and checking saved wrong picks.

import { countryDistanceKm, nearestCountries } from '../geo/nearby.js';
import { matchCountry, normaliseName, ALT_NAMES } from '../names.js';
import { shuffle } from '../rng.js';
import { createRound, extendRound, newRoundData, validateRoundData, DEFAULT_MAX_TRIES } from './round.js';
import { createPickRound, newPickData, validatePickData } from './pick-round.js';

export const NEARBY_POOL = 6;   // Easy picks its 3 wrong answers from this many nearest countries
export const EASY_WRONG = 3;

// The answer plus 3 of its nearest neighbours in the pool, shuffled ids. Fewer if the pool is small.
export function nearbyChoices(target, pool, rng, nearestFn = nearestCountries) {
  const wrong = shuffle(nearestFn(target, pool, NEARBY_POOL), rng).slice(0, EASY_WRONG);
  return shuffle([target, ...wrong], rng).map((c) => c.id);
}

export const firstLetterHint = (country) => `Starts with ${normaliseName(country.name)[0].toUpperCase()}`;

// Saved wrong picks for the current country: one per miss, unique, known ids, never the target. → a copy, or null.
export function validTried(tried, valid, knownIds) {
  const target = valid.order[valid.init.index];
  if (!Array.isArray(tried) || tried.length !== valid.init.misses || new Set(tried).size !== tried.length) return null;
  if (!tried.every((id) => typeof id === 'string' && knownIds.has(id) && id !== target.id)) return null;
  return [...tried];
}

// Saved choices: unique known ids, the target among them.
export const validChoices = (choices, valid, knownIds) => Array.isArray(choices) && new Set(choices).size === choices.length
  && choices.includes(valid.order[valid.init.index].id) && choices.every((id) => typeof id === 'string' && knownIds.has(id));

export function createNameCountry(countries, { rng = Math.random, limit, only, anyOrder = false, ...opts } = {}) {
  if (anyOrder) {
    const { order, init } = newPickData(countries, { rng, limit, only });
    return buildAnyOrder(order, init, { ...opts, rng, pool: countries }, {});
  }
  const { order, init } = newRoundData(countries, { rng, limit, only });
  return buildGame(order, init, { ...opts, rng, pool: countries }, {});
}

// Rebuilds a game from game.toJSON() data, or returns null if the data doesn't fit these countries.
export function restoreNameCountry(countries, data, { maxTries = DEFAULT_MAX_TRIES, rng = Math.random, anyOrder = false, ...opts } = {}) {
  if (anyOrder) return restoreAnyOrder(countries, data, { ...opts, maxTries, rng });
  const valid = validateRoundData(countries, data, maxTries);
  if (!valid) return null;
  const known = new Set([...(opts.all ?? countries), ...countries].map((c) => c.id));
  const tried = validTried(data.tried, valid, known);
  if (!tried) return null;
  const choices = validChoices(data.choices, valid, known) ? [...data.choices] : null;
  return buildGame(valid.order, valid.init, { ...opts, maxTries, rng, pool: countries }, { tried, choices });
}

function buildGame(order, init, opts, restored) {
  const {
    maxTries = DEFAULT_MAX_TRIES, level = 'medium', rng = Math.random, pool,
    all = pool, nearestFn = nearestCountries, distanceFn = countryDistanceKm, answer = null,
  } = opts;
  const answerName = answer ? answer.nameOf : (c) => c.name; // what the player is asked for, shown in choices and the hint
  const byId = new Map([...pool, ...all].map((c) => [c.id, c]));
  const easy = level === 'easy';

  let tried = restored.tried ?? [];                       // ids guessed wrongly for the current country
  let choices = easy ? restored.choices ?? null : null;   // Easy: ids in display order
  const makeChoices = () => (easy && round.current ? nearbyChoices(round.current, pool, rng, nearestFn) : null);

  const round = createRound(order, init, {
    maxTries,
    hintFor: (c) => firstLetterHint({ name: answerName(c) }),
    onAdvance: () => { tried = []; choices = makeChoices(); },
  });
  choices ??= makeChoices();

  // A wrong guess of a real country: costs a try.
  function wrong(id) {
    tried.push(id);
    return round.miss(id, distanceFn(byId.get(id), round.current));
  }

  const status = () => ({ triesLeft: round.triesLeft, hint: round.hint });

  // Hard, capitals: match the typed text against every country's accepted capital names. A name two countries share
  // (Jerusalem) counts when the target is one of them; otherwise it is taken as the first of them not yet tried.
  function guessCapital(text) {
    const m = matchCountry(text, answer.list, answer.table ?? ALT_NAMES);
    if (m.type === 'unknown') return { type: 'unknown', ...status() };
    const ids = m.type === 'match' ? [m.id] : m.ids;
    if (ids.includes(round.current.id)) return round.correct();
    const fresh = ids.filter((id) => !tried.includes(id));
    if (!fresh.length) return { type: 'repeat', id: ids[0], ...status() };
    return wrong(fresh[0]);
  }

  return extendRound(round, {
    get level() { return level; },
    get tried() { return [...tried]; },
    get choices() { return choices ? choices.map((id) => ({ id, name: answerName(byId.get(id)) })) : null; },

    // Easy and Medium: the player picked a country.
    pick(id) {
      if (round.phase !== 'asking' || level === 'hard' || !id || tried.includes(id)) return { type: 'ignored' };
      if (easy ? !choices.includes(id) : !all.some((c) => c.id === id)) return { type: 'ignored' };
      return id === round.current.id ? round.correct() : wrong(id);
    },

    // Hard: the player typed a name.
    guessText(text) {
      if (round.phase !== 'asking' || level !== 'hard') return { type: 'ignored' };
      if (answer) return guessCapital(text);
      const m = matchCountry(text, all);
      if (m.type === 'unknown') return { type: 'unknown', ...status() };
      if (m.type === 'ambiguous') return { type: 'ambiguous', ids: m.ids, ...status() };
      if (m.id === round.current.id) return round.correct();
      if (tried.includes(m.id)) return { type: 'repeat', id: m.id, ...status() };
      return wrong(m.id);
    },

    toJSON() {
      const json = { ...round.toJSON(), tried: [...tried] };
      if (easy) json.choices = choices ? [...choices] : [];
      return json;
    },
  });
}

// --- Any order (M21): the player clicks a country still to do (select), then names it at the chosen level. Pure, on pick-round.js.
// Each country keeps its own wrong guesses (`tried`) and Easy buttons (`choices`), so switching away and back loses nothing.
// Easy and Medium narrow as countries are done: the buttons and the list hold only countries still to do. Hard says "already named".

const isIdMap = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

function restoreAnyOrder(countries, data, { maxTries, rng, ...opts }) {
  const valid = validatePickData(countries, data, maxTries);
  if (!valid) return null;
  const known = new Set([...(opts.all ?? countries), ...countries].map((c) => c.id));
  const pending = new Set(valid.order.map((c) => c.id).filter((id) => !valid.init.log.some((e) => e[0] === id)));
  const tried = new Map(), choices = new Map();
  const savedTried = data.tried ?? {};
  if (!isIdMap(savedTried)) return null;
  for (const [id, list] of Object.entries(savedTried)) {
    if (!pending.has(id) || !Array.isArray(list) || new Set(list).size !== list.length) return null;
    if (!list.every((t) => typeof t === 'string' && known.has(t) && t !== id)) return null;
    if (list.length !== (valid.init.misses[id] ?? 0)) return null;
    if (list.length) tried.set(id, [...list]);
  }
  for (const id of Object.keys(valid.init.misses)) if (!tried.has(id)) return null; // a country with tries used must say what was tried
  if (isIdMap(data.choices)) { // a bad entry is drawn again when its country is selected
    for (const [id, list] of Object.entries(data.choices)) {
      if (pending.has(id) && Array.isArray(list) && new Set(list).size === list.length && list.includes(id) && list.every((c) => typeof c === 'string' && known.has(c))) choices.set(id, [...list]);
    }
  }
  return buildAnyOrder(valid.order, valid.init, { ...opts, maxTries, rng, pool: countries }, { tried, choices });
}

function buildAnyOrder(order, init, opts, restored) {
  const { maxTries = DEFAULT_MAX_TRIES, level = 'medium', rng = Math.random, pool, all = pool, nearestFn = nearestCountries, distanceFn = countryDistanceKm } = opts;
  const byId = new Map([...pool, ...all].map((c) => [c.id, c]));
  const easy = level === 'easy';
  const triedBy = restored.tried ?? new Map();          // pending id → ids guessed wrongly for it
  const choicesBy = restored.choices ?? new Map();      // Easy: pending id → the ids drawn for it, in display order

  const core = createPickRound(order, init, { maxTries, hintFor: (c) => firstLetterHint(c) });
  const current = () => core.current;
  const triedOf = (id) => triedBy.get(id) ?? [];
  const drawChoices = (id) => { if (easy && !choicesBy.has(id)) choicesBy.set(id, nearbyChoices(byId.get(id), core.pending(), rng, nearestFn)); };
  if (core.current) drawChoices(core.current.id);
  const shown = (id) => (choicesBy.get(id) ?? []).filter((c) => c === id || !core.isDone(c)); // countries done since are dropped
  const forget = (id) => { triedBy.delete(id); choicesBy.delete(id); };

  const status = () => ({ triesLeft: core.triesLeft, hint: core.hint });

  // The result of a wrong answer: costs a try for the current country; a country out of tries is resolved at once.
  function wrong(id) {
    const target = current();
    const wasTried = triedOf(target.id);
    triedBy.set(target.id, [...wasTried, id]);
    const r = core.miss(id, distanceFn(byId.get(id), target));
    if (r.revealed) forget(target.id);
    return r;
  }
  function right() {
    const id = current().id;
    const r = core.correct();
    forget(id);
    return r;
  }

  return extendRound(core, {
    get anyOrder() { return true; },
    get level() { return level; },
    get tried() { const c = current(); return c ? [...triedOf(c.id)] : []; },
    get choices() { const c = current(); return easy && c ? shown(c.id).map((id) => ({ id, name: byId.get(id).name })) : null; },
    // Medium's list: the game's countries still to do, in round order (the panel sorts them).
    get remaining() { return core.pending(); },

    // The player clicked a country. → { type: 'selected', id } or { type: 'ignored' } (done, not in the game, or unknown).
    select(id) {
      if (!core.select(id)) return { type: 'ignored' };
      drawChoices(id);
      return { type: 'selected', id };
    },

    // Easy and Medium: the player picked a country for the selected one.
    pick(id) {
      const target = current();
      if (!target || level === 'hard' || !id || triedOf(target.id).includes(id)) return { type: 'ignored' };
      if (easy ? !shown(target.id).includes(id) : core.isDone(id) || !core.isInGame(id)) return { type: 'ignored' };
      return id === target.id ? right() : wrong(id);
    },

    // Hard: the player typed a name. A country already done is named for free.
    guessText(text) {
      const target = current();
      if (!target || level !== 'hard') return { type: 'ignored' };
      const m = matchCountry(text, all);
      if (m.type === 'unknown') return { type: 'unknown', ...status() };
      if (m.type === 'ambiguous') return { type: 'ambiguous', ids: m.ids, ...status() };
      if (m.id === target.id) return right();
      if (core.isDone(m.id)) return { type: 'already', id: m.id, ...status() };
      if (triedOf(target.id).includes(m.id)) return { type: 'repeat', id: m.id, ...status() };
      return wrong(m.id);
    },

    skip() {
      const target = current();
      const r = core.skip();
      if (target && r.type === 'revealed') forget(target.id);
      return r;
    },

    endEarly() {
      const r = core.endEarly();
      triedBy.clear();
      choicesBy.clear();
      return r;
    },

    toJSON() {
      const keep = (map) => Object.fromEntries([...map].filter(([id]) => !core.isDone(id)).map(([id, list]) => [id, [...list]]));
      const json = { ...core.toJSON(), tried: keep(triedBy) };
      if (easy) json.choices = keep(choicesBy);
      return json;
    },
  });
}
