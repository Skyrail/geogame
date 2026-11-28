// "Name the country": pure game logic, three levels. No DOM and no map calls; the shell turns results into colours and text.
//   easy:   pick from 4 buttons (the answer plus 3 of its 6 nearest neighbours in the pool)
//   medium: pick from a list of all countries
//   hard:   type the name
// `countries` is the pool being played (a region, say); `all` is every country (what Hard matches and Medium lists).
// `answer` (optional) turns it into "Name the capital": { nameOf(country) → the primary answer, list: stand-ins shaped like countries
// (id, name, altNames) for every country's accepted answers, table: extra spellings }. Without it the answer is the country's name.
// Also the helpers Pick the flag shares: Easy's nearby choices, the first-letter hint and checking saved wrong picks.

import { countryDistanceKm, nearestCountries } from '../geo/nearby.js';
import { matchCountry, normaliseName, ALT_NAMES } from '../names.js';
import { shuffle } from '../rng.js';
import { createRound, extendRound, newRoundData, validateRoundData, DEFAULT_MAX_TRIES } from './round.js';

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

export function createNameCountry(countries, { rng = Math.random, limit, only, ...opts } = {}) {
  const { order, init } = newRoundData(countries, { rng, limit, only });
  return buildGame(order, init, { ...opts, rng, pool: countries }, {});
}

// Rebuilds a game from game.toJSON() data, or returns null if the data doesn't fit these countries.
export function restoreNameCountry(countries, data, { maxTries = DEFAULT_MAX_TRIES, rng = Math.random, ...opts } = {}) {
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
