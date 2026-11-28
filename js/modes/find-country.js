// "Find the country": pure game logic. No DOM and no map calls; the shell turns results into colours and text.

import { distanceToBorderKm } from '../geo/distance.js';
import { shuffle } from '../rng.js';
import { DEFAULT_MAX_TRIES, createRound, extendRound, validateRoundData } from './round.js';

export { DEFAULT_MAX_TRIES };

// `limit`: a positive integer below countries.length keeps only the first `limit` of the shuffled countries (short mode).
export function createFindCountry(countries, { rng = Math.random, limit = null, ...opts } = {}) {
  let order = shuffle(countries, rng);
  if (Number.isInteger(limit) && limit > 0 && limit < order.length) order = order.slice(0, limit);
  return buildGame(order, { index: 0, misses: 0, phase: null, log: [] }, opts);
}

// Rebuilds a game from game.toJSON() data, or returns null if the data doesn't fit these countries.
// `order` may be any subset of the countries (e.g. a short or regional game).
export function restoreFindCountry(countries, data, { maxTries = DEFAULT_MAX_TRIES, ...opts } = {}) {
  const valid = validateRoundData(countries, data, maxTries);
  if (!valid) return null;
  return buildGame(valid.order, valid.init, { ...opts, maxTries });
}

// `hints: false` turns the subregion hint off (a region where every country shares one subregion has nothing to tell apart).
function buildGame(order, init, { distanceFn = distanceToBorderKm, maxTries = DEFAULT_MAX_TRIES, hints = true } = {}) {
  const round = createRound(order, init, { maxTries });
  // The subregion hint shows on the last try (after maxTries − 1 misses), never when there is only one try.
  const hintAfter = maxTries > 1 ? maxTries - 1 : Infinity;

  return extendRound(round, {
    get hint() { return hints && round.phase !== 'complete' && round.misses >= hintAfter ? round.current.subregion : null; },

    click(id, lonLat) {
      if (round.phase !== 'asking' || !id || round.isDone(id)) return { type: 'ignored' };
      const target = round.current;
      if (id === target.id) {
        round.correct();
        return { type: 'correct', id };
      }
      const revealed = round.miss();
      const km = lonLat ? distanceFn(lonLat, target.polygons) : null;
      const result = { type: 'wrong', id, km, triesLeft: round.triesLeft, hint: hints && round.misses >= hintAfter ? target.subregion : null };
      if (revealed) {
        result.revealed = true;
        result.targetId = target.id;
      }
      return result;
    },
  });
}
