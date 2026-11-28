// "Name the country": pure game logic, three levels. No DOM and no map calls; the shell turns results into colours and text.
//   easy:   pick from 4 buttons (the answer plus 3 of its 6 nearest neighbours in the pool)
//   medium: pick from a list of all countries
//   hard:   type the name
// `countries` is the pool being played (a region, say); `all` is every country (what Hard matches and Medium lists).

import { countryDistanceKm, nearestCountries } from '../geo/nearby.js';
import { matchCountry, normaliseName } from '../names.js';
import { shuffle } from '../rng.js';
import { DEFAULT_MAX_TRIES, createRound, extendRound, validateRoundData } from './round.js';

export { DEFAULT_MAX_TRIES };
export const LEVELS = ['easy', 'medium', 'hard'];
export const NEARBY_POOL = 6;   // Easy picks its 3 wrong answers from this many nearest countries
export const EASY_WRONG = 3;

export function createNameCountry(countries, { rng = Math.random, limit = null, ...opts } = {}) {
  let order = shuffle(countries, rng);
  if (Number.isInteger(limit) && limit > 0 && limit < order.length) order = order.slice(0, limit);
  return buildGame(order, { index: 0, misses: 0, phase: null, log: [] }, { ...opts, rng, pool: countries }, {});
}

// Rebuilds a game from game.toJSON() data, or returns null if the data doesn't fit these countries.
export function restoreNameCountry(countries, data, { maxTries = DEFAULT_MAX_TRIES, rng = Math.random, ...opts } = {}) {
  const valid = validateRoundData(countries, data, maxTries);
  if (!valid) return null;
  const all = opts.all ?? countries;
  const known = new Set([...all, ...countries].map((c) => c.id));
  const target = valid.order[valid.init.index];
  const { tried, choices } = data;
  if (!Array.isArray(tried) || tried.length !== valid.init.misses || new Set(tried).size !== tried.length) return null;
  if (!tried.every((id) => typeof id === 'string' && known.has(id) && id !== target.id)) return null;
  const okChoices = Array.isArray(choices) && choices.length > 0 && new Set(choices).size === choices.length
    && choices.includes(target.id) && choices.every((id) => typeof id === 'string' && known.has(id));
  return buildGame(valid.order, valid.init, { ...opts, maxTries, rng, pool: countries }, { tried: [...tried], choices: okChoices ? [...choices] : null });
}

function buildGame(order, init, opts, restored) {
  const {
    maxTries = DEFAULT_MAX_TRIES, level = 'medium', rng = Math.random, pool,
    all = pool, nearestFn = nearestCountries, distanceFn = countryDistanceKm,
  } = opts;
  const byId = new Map([...pool, ...all].map((c) => [c.id, c]));
  const hintAfter = maxTries > 1 ? maxTries - 1 : Infinity;   // the hint shows on the last try, never with 1 try

  let tried = restored.tried ?? [];     // ids guessed wrongly for the current country
  let choices = restored.choices ?? null; // Easy: ids in display order

  // The answer plus 3 of its nearest neighbours in the pool, shuffled. Fewer if the pool is small.
  function makeChoices(target) {
    const near = nearestFn(target, pool, NEARBY_POOL);
    const wrong = shuffle(near, rng).slice(0, EASY_WRONG);
    return shuffle([target, ...wrong], rng).map((c) => c.id);
  }

  const round = createRound(order, init, {
    maxTries,
    onAdvance: () => {
      tried = [];
      choices = level === 'easy' && round.current ? makeChoices(round.current) : null;
    },
  });
  if (level === 'easy' && round.current && !choices) choices = makeChoices(round.current);
  if (level !== 'easy') choices = null;

  const hintNow = () => (round.phase !== 'complete' && round.misses >= hintAfter
    ? `Starts with ${normaliseName(round.current.name)[0].toUpperCase()}` : null);

  const status = () => ({ triesLeft: round.triesLeft, hint: hintNow() });

  // A wrong guess of a real country: costs a try.
  function wrong(id) {
    const target = round.current;
    tried.push(id);
    const revealed = round.miss();
    const km = distanceFn(byId.get(id), target);
    const result = { type: 'wrong', id, km, triesLeft: round.triesLeft, hint: round.misses >= hintAfter ? `Starts with ${normaliseName(target.name)[0].toUpperCase()}` : null };
    if (revealed) {
      result.revealed = true;
      result.targetId = target.id;
    }
    return result;
  }

  function correct(id) {
    round.correct();
    return { type: 'correct', id };
  }

  return extendRound(round, {
    get level() { return level; },
    get hint() { return hintNow(); },
    get tried() { return [...tried]; },
    get choices() { return choices ? choices.map((id) => ({ id, name: byId.get(id).name })) : null; },

    // Easy and Medium: the player picked a country.
    pick(id) {
      if (round.phase !== 'asking' || level === 'hard' || !id || tried.includes(id)) return { type: 'ignored' };
      if (level === 'easy' ? !choices.includes(id) : !all.some((c) => c.id === id)) return { type: 'ignored' };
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
      if (level === 'easy') json.choices = choices ? [...choices] : [];
      return json;
    },
  });
}
