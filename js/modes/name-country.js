// "Name the country": pure game logic, three levels. No DOM and no map calls; the shell turns results into colours and text.
//   easy:   pick from 4 buttons (the answer plus 3 of its 6 nearest neighbours in the pool)
//   medium: pick from a list of all countries
//   hard:   type the name
// `countries` is the pool being played (a region, say); `all` is every country (what Hard matches and Medium lists).
// Also the helpers Pick the flag shares: Easy's nearby choices, the first-letter hint and checking saved wrong picks.

import { countryDistanceKm, nearestCountries } from '../geo/nearby.js';
import { matchCountry, normaliseName } from '../names.js';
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
  const { choices } = data;
  const okChoices = Array.isArray(choices) && choices.length > 0 && new Set(choices).size === choices.length
    && choices.includes(valid.order[valid.init.index].id) && choices.every((id) => typeof id === 'string' && known.has(id));
  return buildGame(valid.order, valid.init, { ...opts, maxTries, rng, pool: countries }, { tried, choices: okChoices ? [...choices] : null });
}

function buildGame(order, init, opts, restored) {
  const {
    maxTries = DEFAULT_MAX_TRIES, level = 'medium', rng = Math.random, pool,
    all = pool, nearestFn = nearestCountries, distanceFn = countryDistanceKm,
  } = opts;
  const byId = new Map([...pool, ...all].map((c) => [c.id, c]));
  const easy = level === 'easy';

  let tried = restored.tried ?? [];                       // ids guessed wrongly for the current country
  let choices = easy ? restored.choices ?? null : null;   // Easy: ids in display order
  const makeChoices = () => (easy && round.current ? nearbyChoices(round.current, pool, rng, nearestFn) : null);

  const round = createRound(order, init, {
    maxTries,
    hintFor: firstLetterHint,
    onAdvance: () => { tried = []; choices = makeChoices(); },
  });
  choices ??= makeChoices();

  // A wrong guess of a real country: costs a try.
  function wrong(id) {
    tried.push(id);
    return round.miss(id, distanceFn(byId.get(id), round.current));
  }

  function correct(id) {
    round.correct();
    return { type: 'correct', id };
  }

  const status = () => ({ triesLeft: round.triesLeft, hint: round.hint });

  return extendRound(round, {
    get level() { return level; },
    get tried() { return [...tried]; },
    get choices() { return choices ? choices.map((id) => ({ id, name: byId.get(id).name })) : null; },

    // Easy and Medium: the player picked a country.
    pick(id) {
      if (round.phase !== 'asking' || level === 'hard' || !id || tried.includes(id)) return { type: 'ignored' };
      if (easy ? !choices.includes(id) : !all.some((c) => c.id === id)) return { type: 'ignored' };
      return id === round.current.id ? correct(id) : wrong(id);
    },

    // Hard: the player typed a name.
    guessText(text) {
      if (round.phase !== 'asking' || level !== 'hard') return { type: 'ignored' };
      const m = matchCountry(text, all);
      if (m.type === 'unknown') return { type: 'unknown', ...status() };
      if (m.type === 'ambiguous') return { type: 'ambiguous', ids: m.ids, ...status() };
      if (m.id === round.current.id) return correct(m.id);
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
