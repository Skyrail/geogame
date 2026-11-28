// "Find the country": pure game logic. No DOM and no map calls; the shell turns results into colours and text.

import { distanceToBorderKm } from '../geo/distance.js';
import { shuffle } from '../rng.js';

export const DEFAULT_MAX_TRIES = 3;

export function createFindCountry(countries, { rng = Math.random, distanceFn = distanceToBorderKm, maxTries = DEFAULT_MAX_TRIES } = {}) {
  // The subregion hint shows on the last try (after maxTries − 1 misses), never when there is only one try.
  const hintAfter = maxTries > 1 ? maxTries - 1 : Infinity;
  const order = shuffle(countries, rng);
  const done = new Set(); // ids that are found or missed
  let index = 0;
  let misses = 0;
  let found = 0;
  let missed = 0;
  let phase = order.length ? 'asking' : 'complete';

  const current = () => (phase === 'complete' ? null : order[index]);

  function advance() {
    index++;
    misses = 0;
    phase = index >= order.length ? 'complete' : 'asking';
  }

  function reveal() {
    missed++;
    done.add(order[index].id);
    phase = 'revealed';
  }

  const game = {
    get current() { return current(); },
    get maxTries() { return maxTries; },
    get triesLeft() { return phase === 'complete' ? 0 : maxTries - misses; },
    get hint() { return phase !== 'complete' && misses >= hintAfter ? order[index].subregion : null; },
    get phase() { return phase; },
    get stats() {
      return { found, missed, total: order.length, remaining: order.length - found - missed };
    },
    isComplete: () => phase === 'complete',

    click(id, lonLat) {
      if (phase !== 'asking' || !id || done.has(id)) return { type: 'ignored' };
      const target = order[index];
      if (id === target.id) {
        found++;
        done.add(id);
        advance();
        return { type: 'correct', id };
      }
      misses++;
      const km = lonLat ? distanceFn(lonLat, target.polygons) : null;
      const result = { type: 'wrong', id, km, triesLeft: maxTries - misses, hint: game.hint };
      if (misses >= maxTries) {
        reveal();
        result.revealed = true;
        result.targetId = target.id;
      }
      return result;
    },

    skip() {
      if (phase !== 'asking') return { type: 'ignored' };
      const id = order[index].id;
      reveal();
      return { type: 'revealed', id, reason: 'skipped' };
    },

    next() {
      if (phase !== 'revealed') return { type: 'ignored' };
      advance();
      return { type: 'next', id: current()?.id ?? null, complete: phase === 'complete' };
    },
  };
  return game;
}
