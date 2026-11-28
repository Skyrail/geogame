// "Find the country": pure game logic. No DOM and no map calls; the shell turns results into colours and text.
// Name the flag plays the same game (the shell shows a flag instead of the name).

import { distanceToBorderKm } from '../geo/distance.js';
import { createRound, extendRound, newRoundData, validateRoundData, DEFAULT_MAX_TRIES } from './round.js';

// `limit`: a positive integer below countries.length keeps only the first `limit` of the shuffled countries (short mode).
// `only`: ids to play instead of all of `countries` (a review round; see newRoundData).
export function createFindCountry(countries, { rng, limit, only, ...opts } = {}) {
  const { order, init } = newRoundData(countries, { rng, limit, only });
  return buildGame(order, init, opts);
}

// Rebuilds a game from game.toJSON() data, or returns null if the data doesn't fit these countries.
// `order` may be any subset of the countries (e.g. a short or regional game).
export function restoreFindCountry(countries, data, { maxTries = DEFAULT_MAX_TRIES, ...opts } = {}) {
  const valid = validateRoundData(countries, data, maxTries);
  return valid && buildGame(valid.order, valid.init, { ...opts, maxTries });
}

// `hints: false` turns the subregion hint off (a region where every country shares one subregion has nothing to tell apart).
function buildGame(order, init, { distanceFn = distanceToBorderKm, maxTries = DEFAULT_MAX_TRIES, hints = true } = {}) {
  const round = createRound(order, init, { maxTries, hintFor: (t) => (hints ? t.subregion : null) });

  return extendRound(round, {
    click(id, lonLat) {
      if (round.phase !== 'asking' || !id || round.isDone(id)) return { type: 'ignored' };
      const target = round.current;
      if (id === target.id) {
        round.correct();
        return { type: 'correct', id };
      }
      return round.miss(id, lonLat ? distanceFn(lonLat, target.polygons) : null);
    },
  });
}
