// "Pick the flag": a country is highlighted and the player picks its flag from a set. Pure game logic, no DOM, no map calls.
//   easy:   4 flags: the answer plus 3 of its 6 nearest neighbours in the pool (as Name's Easy)
//   medium: 4 flags: the answer plus up to 3 look-alikes, topped up with random countries
//   hard:   8 flags: the answer plus up to 4 look-alikes, topped up with random countries
// `countries` is the pool being played (a region, say); `all` is every country (where look-alikes and top-ups come from).

import { countryDistanceKm, nearestCountries } from '../geo/nearby.js';
import { similarFlags } from '../flags.js';
import { shuffle } from '../rng.js';
import { createRound, extendRound, newRoundData, validateRoundData, DEFAULT_MAX_TRIES } from './round.js';
import { nearbyChoices, firstLetterHint, validTried } from './name-country.js';

export const CHOICE_COUNT = { easy: 4, medium: 4, hard: 8 };
export const LOOKALIKES = { easy: 0, medium: 3, hard: 4 };

export function createFlagPick(countries, { rng = Math.random, limit, only, ...opts } = {}) {
  const { order, init } = newRoundData(countries, { rng, limit, only });
  return buildGame(order, init, { ...opts, rng, pool: countries }, {});
}

// Rebuilds a game from game.toJSON() data, or returns null if the data doesn't fit these countries.
export function restoreFlagPick(countries, data, { maxTries = DEFAULT_MAX_TRIES, rng = Math.random, ...opts } = {}) {
  const valid = validateRoundData(countries, data, maxTries);
  if (!valid) return null;
  const all = opts.all ?? countries;
  const tried = validTried(data.tried, valid, new Set([...all, ...countries].map((c) => c.id)));
  if (!tried) return null;
  const { choices } = data;
  const level = opts.level ?? 'medium';
  const allIds = new Set(all.map((c) => c.id));
  const size = CHOICE_COUNT[level] ?? CHOICE_COUNT.medium;
  const sizeOk = Array.isArray(choices) && (level === 'easy'
    ? choices.length <= size && choices.length >= Math.min(size, countries.length)
    : choices.length === Math.min(size, all.length));
  const okChoices = sizeOk && new Set(choices).size === choices.length && choices.includes(valid.order[valid.init.index].id)
    && choices.every((id) => typeof id === 'string' && allIds.has(id));
  // Every tried flag must have been one of the choices.
  if (okChoices && !tried.every((id) => choices.includes(id))) return null;
  return buildGame(valid.order, valid.init, { ...opts, maxTries, rng, pool: countries }, { tried, choices: okChoices ? [...choices] : null });
}

function buildGame(order, init, opts, restored) {
  const {
    maxTries = DEFAULT_MAX_TRIES, level = 'medium', rng = Math.random, pool,
    all = pool, nearestFn = nearestCountries, similarFn = similarFlags, distanceFn = countryDistanceKm,
  } = opts;
  const byId = new Map([...pool, ...all].map((c) => [c.id, c]));
  const allIds = new Set(all.map((c) => c.id));
  const size = CHOICE_COUNT[level] ?? CHOICE_COUNT.medium;

  let tried = restored.tried ?? [];       // ids guessed wrongly for the current country
  let choices = restored.choices ?? null; // ids in display order

  // The answer plus its other flags, shuffled. Fewer if there aren't enough countries.
  function makeChoices(target) {
    if (!target) return null;
    if (level === 'easy') return nearbyChoices(target, pool, rng, nearestFn);
    const alike = shuffle(similarFn(target.id, all.length).filter((id) => id !== target.id && allIds.has(id)), rng)
      .slice(0, LOOKALIKES[level]);
    const rest = shuffle(all.filter((c) => c.id !== target.id && !alike.includes(c.id)), rng).map((c) => c.id);
    return shuffle([target.id, ...alike, ...rest].slice(0, size), rng);
  }

  const round = createRound(order, init, {
    maxTries,
    hintFor: firstLetterHint,
    onAdvance: () => { tried = []; choices = makeChoices(round.current); },
  });
  choices ??= makeChoices(round.current);

  return extendRound(round, {
    get level() { return level; },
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
      return round.miss(id, distanceFn(byId.get(id), target));
    },

    toJSON() {
      return { ...round.toJSON(), tried: [...tried], choices: choices ? [...choices] : [] };
    },
  });
}
