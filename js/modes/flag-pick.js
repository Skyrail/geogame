// "Pick the flag": a country is highlighted and the player picks its flag from a set. Pure game logic, no DOM, no map calls.
//   easy:   4 flags: the answer plus 3 of its 6 nearest neighbours in the pool (as Name's Easy)
//   medium: 4 flags: the answer plus up to 3 look-alikes, topped up with random countries
//   hard:   8 flags: the answer plus up to 4 look-alikes, topped up with random countries
// `countries` is the pool being played (a region, say); `all` is every country (where look-alikes and top-ups come from).

import { countryDistanceKm, nearestCountries } from '../geo/nearby.js';
import { normaliseName } from '../names.js';
import { similarFlags } from '../flags.js';
import { shuffle } from '../rng.js';
import { DEFAULT_MAX_TRIES, createRound, extendRound, validateRoundData } from './round.js';
import { NEARBY_POOL, EASY_WRONG } from './name-country.js';

export { DEFAULT_MAX_TRIES };
export const LEVELS = ['easy', 'medium', 'hard'];
export const CHOICE_COUNT = { easy: 4, medium: 4, hard: 8 };
export const LOOKALIKES = { easy: 0, medium: 3, hard: 4 };

export function createFlagPick(countries, { rng = Math.random, limit = null, ...opts } = {}) {
  let order = shuffle(countries, rng);
  if (Number.isInteger(limit) && limit > 0 && limit < order.length) order = order.slice(0, limit);
  return buildGame(order, { index: 0, misses: 0, phase: null, log: [] }, { ...opts, rng, pool: countries }, {});
}

// Rebuilds a game from game.toJSON() data, or returns null if the data doesn't fit these countries.
export function restoreFlagPick(countries, data, { maxTries = DEFAULT_MAX_TRIES, rng = Math.random, ...opts } = {}) {
  const valid = validateRoundData(countries, data, maxTries);
  if (!valid) return null;
  const all = opts.all ?? countries;
  const level = opts.level ?? 'medium';
  const known = new Set([...all, ...countries].map((c) => c.id));
  const target = valid.order[valid.init.index];
  const { tried, choices } = data;
  if (!Array.isArray(tried) || tried.length !== valid.init.misses || new Set(tried).size !== tried.length) return null;
  if (!tried.every((id) => typeof id === 'string' && known.has(id) && id !== target.id)) return null;
  const allIds = new Set(all.map((c) => c.id));
  const size = CHOICE_COUNT[level] ?? CHOICE_COUNT.medium;
  const sizeOk = Array.isArray(choices) && (level === 'easy'
    ? choices.length <= size && choices.length >= Math.min(size, countries.length)
    : choices.length === Math.min(size, all.length));
  const okChoices = sizeOk && new Set(choices).size === choices.length && choices.includes(target.id)
    && choices.every((id) => typeof id === 'string' && allIds.has(id));
  // Every tried flag must have been one of the choices.
  const triedOk = !okChoices || tried.every((id) => choices.includes(id));
  if (!triedOk) return null;
  return buildGame(valid.order, valid.init, { ...opts, maxTries, rng, pool: countries }, { tried: [...tried], choices: okChoices ? [...choices] : null });
}

function buildGame(order, init, opts, restored) {
  const {
    maxTries = DEFAULT_MAX_TRIES, level = 'medium', rng = Math.random, pool,
    all = pool, nearestFn = nearestCountries, similarFn = similarFlags, distanceFn = countryDistanceKm,
  } = opts;
  const byId = new Map([...pool, ...all].map((c) => [c.id, c]));
  const allIds = new Set(all.map((c) => c.id));
  const hintAfter = maxTries > 1 ? maxTries - 1 : Infinity;   // the hint shows on the last try, never with 1 try
  const size = CHOICE_COUNT[level] ?? CHOICE_COUNT.medium;

  let tried = restored.tried ?? [];       // ids guessed wrongly for the current country
  let choices = restored.choices ?? null; // ids in display order

  // The answer plus its other flags, shuffled. Fewer if there aren't enough countries.
  function makeChoices(target) {
    if (level === 'easy') {
      const near = nearestFn(target, pool, NEARBY_POOL);
      const wrong = shuffle(near, rng).slice(0, EASY_WRONG);
      return shuffle([target, ...wrong], rng).map((c) => c.id);
    }
    const alike = shuffle(similarFn(target.id, all.length).filter((id) => id !== target.id && allIds.has(id)), rng)
      .slice(0, LOOKALIKES[level]);
    const rest = shuffle(all.filter((c) => c.id !== target.id && !alike.includes(c.id)), rng).map((c) => c.id);
    const ids = [target.id, ...alike, ...rest].slice(0, size);
    return shuffle(ids, rng);
  }

  const round = createRound(order, init, {
    maxTries,
    onAdvance: () => {
      tried = [];
      choices = round.current ? makeChoices(round.current) : null;
    },
  });
  if (round.current && !choices) choices = makeChoices(round.current);

  const hintFor = (target) => `Starts with ${normaliseName(target.name)[0].toUpperCase()}`;
  const hintNow = () => (round.phase !== 'complete' && round.misses >= hintAfter ? hintFor(round.current) : null);

  return extendRound(round, {
    get level() { return level; },
    get hint() { return hintNow(); },
    get tried() { return [...tried]; },
    get choices() { return choices ? choices.map((id) => ({ id })) : []; },

    // The player picked a flag. Only a flag on screen and not already tried counts.
    pick(id) {
      if (round.phase !== 'asking' || !id || !choices || !choices.includes(id) || tried.includes(id)) return { type: 'ignored' };
      const target = round.current;
      if (id === target.id) {
        round.correct();
        return { type: 'correct', id };
      }
      tried.push(id);
      const revealed = round.miss();
      const result = { type: 'wrong', id, km: distanceFn(byId.get(id), target), triesLeft: round.triesLeft, hint: round.misses >= hintAfter ? hintFor(target) : null };
      if (revealed) {
        result.revealed = true;
        result.targetId = target.id;
      }
      return result;
    },

    toJSON() {
      return { ...round.toJSON(), tried: [...tried], choices: choices ? [...choices] : [] };
    },
  });
}
