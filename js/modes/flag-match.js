// "Match the flags": a tray of flags, and the player puts each one on its country. Pure game logic: no DOM, no map calls.
//
// Unlike the other modes the player chooses which country is "current" (the selected flag), so it is built on pick-round.js (the
// player-chosen round core) rather than round.js's one-at-a-time index. This adds the tray and the click / drop answers.
//
//  - The tray is the first TRAY_SIZE unresolved ids in round order, so the same seed gives the same tray.
//  - Each flag keeps its own tries. A wrong drop on a clickable country costs that flag one try; the last one reveals it (missed).
//  - Drops on the ocean, on a country that is already done, or outside the region never reach the game: they are free.
//  - A revealed flag is resolved at once (there is no Next).

import { distanceToBorderKm } from '../geo/distance.js';
import { createPickRound, newPickData, validatePickData, DEFAULT_MAX_TRIES } from './pick-round.js';

export const TRAY_SIZE = 8;       // flags in the tray on a wide screen
export const TRAY_SIZE_PHONE = 6; // … and on a phone

export function createFlagMatch(countries, { rng, limit, only, ...opts } = {}) {
  const { order, init } = newPickData(countries, { rng, limit, only });
  return buildGame(order, init, opts);
}

// Rebuilds a game from game.toJSON() data, or returns null when it doesn't fit these countries.
export function restoreFlagMatch(countries, data, { maxTries = DEFAULT_MAX_TRIES, ...opts } = {}) {
  const valid = validatePickData(countries, data, maxTries);
  return valid ? buildGame(valid.order, valid.init, { ...opts, maxTries }) : null;
}

function buildGame(order, init, { maxTries = DEFAULT_MAX_TRIES, hints = true, distanceFn = distanceToBorderKm } = {}) {
  const core = createPickRound(order, init, { maxTries, fallback: true, hintFor: (c) => (hints ? c.subregion : null) });

  // All of the core's members (getters stay live) plus the tray and the answers.
  const game = Object.defineProperties({}, {
    ...Object.getOwnPropertyDescriptors(core),
    ...Object.getOwnPropertyDescriptors({
      // The first `n` unresolved ids in round order: the flags in the tray.
      tray: (n = TRAY_SIZE) => core.pendingIds().slice(0, n),

      // Makes a tray flag the current one. → { type: 'selected', id } or { type: 'ignored' } (resolved, not in the tray, or unknown).
      select(id, n = TRAY_SIZE) {
        if (!game.tray(n).includes(id) || !core.select(id)) return { type: 'ignored' };
        return { type: 'selected', id };
      },

      // The current flag was put on country `id` (`lonLat`: where, for the km). Free and ignored when `id` is missing or done.
      // → { type: 'correct', id } | { type: 'wrong', id, km, triesLeft, hint, flagId } plus { revealed: true, targetId } on the last try.
      click(id, lonLat) {
        const target = core.current;
        if (!target || !id || core.isDone(id)) return { type: 'ignored' };
        if (id === target.id) return core.correct();
        return { ...core.miss(id, lonLat ? distanceFn(lonLat, target.polygons) : null), flagId: target.id };
      },

      // Drag: flag `flagId` dropped on country `id`. Selects the flag first, then answers for it.
      drop(flagId, id, lonLat, n = TRAY_SIZE) {
        if (game.select(flagId, n).type !== 'selected') return { type: 'ignored' };
        return game.click(id, lonLat);
      },
    }),
  });
  return game;
}
