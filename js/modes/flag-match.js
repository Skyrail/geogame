// "Match the flags": a tray of flags, and the player puts each one on its country. Pure game logic: no DOM, no map calls.
//
// Unlike the other modes the player chooses which country is "current" (the selected flag), so this has its own small core with
// the same surface the shell uses (current, stats, results, isComplete, endEarly, toJSON, …) rather than round.js's one-at-a-time
// index. It reuses round.js for the shuffled order, the saved shape of results and the shaky/missed rules.
//
//  - The tray is the first TRAY_SIZE unresolved ids in round order, so the same seed gives the same tray.
//  - Each flag keeps its own tries. A wrong drop on a clickable country costs that flag one try; the last one reveals it (missed).
//  - Drops on the ocean, on a country that is already done, or outside the region never reach the game: they are free.
//  - A revealed flag is resolved at once (there is no Next).

import { distanceToBorderKm } from '../geo/distance.js';
import { newRoundData, DEFAULT_MAX_TRIES } from './round.js';

export const TRAY_SIZE = 8;       // flags in the tray on a wide screen
export const TRAY_SIZE_PHONE = 6; // … and on a phone

export function createFlagMatch(countries, { rng, limit, only, ...opts } = {}) {
  const { order } = newRoundData(countries, { rng, limit, only });
  return buildGame(order, { log: [], misses: {}, selected: null }, opts);
}

// Rebuilds a game from game.toJSON() data, or returns null when it doesn't fit these countries.
export function restoreFlagMatch(countries, data, { maxTries = DEFAULT_MAX_TRIES, ...opts } = {}) {
  if (!data || typeof data !== 'object') return null;
  const { order: ids, log, misses, selected } = data;
  const byId = new Map(countries.map((c) => [c.id, c]));
  if (!Array.isArray(ids) || ids.length === 0 || new Set(ids).size !== ids.length) return null;
  if (!ids.every((id) => typeof id === 'string' && byId.has(id))) return null;
  if (!Array.isArray(log)) return null;
  const inOrder = new Set(ids);
  const seen = new Set();
  for (const e of log) {
    if (!Array.isArray(e) || !inOrder.has(e[0]) || seen.has(e[0]) || !Number.isInteger(e[2]) || e[2] < 0) return null;
    if (e[1] === 'found' ? e[2] < 1 : e[1] !== 'missed' && e[1] !== 'unreached') return null;
    seen.add(e[0]);
  }
  if (misses === null || typeof misses !== 'object' || Array.isArray(misses)) return null;
  for (const [id, n] of Object.entries(misses)) {
    if (!inOrder.has(id) || seen.has(id) || !Number.isInteger(n) || n < 1 || n >= maxTries) return null; // only pending flags with tries left
  }
  if (selected !== null && selected !== undefined && (!inOrder.has(selected) || seen.has(selected))) return null;
  if (seen.size >= ids.length && log.length < ids.length) return null;
  return buildGame(ids.map((id) => byId.get(id)), { log: log.map((e) => [...e]), misses: { ...misses }, selected: selected ?? null }, { ...opts, maxTries });
}

function buildGame(order, init, { maxTries = DEFAULT_MAX_TRIES, hints = true, distanceFn = distanceToBorderKm } = {}) {
  const log = init.log;                                   // [id, outcome, tries], in the order they were resolved
  const done = new Set(log.map((e) => e[0]));
  const missesBy = new Map(Object.entries(init.misses));  // pending id → wrong tries used
  let selected = init.selected;
  let endedEarly = false;
  const byId = new Map(order.map((c) => [c.id, c]));

  const pending = () => order.filter((c) => !done.has(c.id));
  const complete = () => done.size >= order.length;
  const currentCountry = () => {
    if (complete()) return null;
    return (selected && !done.has(selected) ? byId.get(selected) : null) ?? pending()[0];
  };
  const misses = (id) => missesBy.get(id) ?? 0;
  const count = (pred) => log.reduce((n, e) => n + (pred(e) ? 1 : 0), 0);
  const onLastTry = (id) => maxTries > 1 && misses(id) >= maxTries - 1;

  function resolve(id, outcome, tries) {
    log.push([id, outcome, tries]);
    done.add(id);
    missesBy.delete(id);
    if (selected === id) selected = null;
  }

  const game = {
    get phase() { return complete() ? 'complete' : 'asking'; },
    get current() { return currentCountry(); },
    get maxTries() { return maxTries; },
    get misses() { const c = currentCountry(); return c ? misses(c.id) : 0; },
    get triesLeft() { const c = currentCountry(); return c ? maxTries - misses(c.id) : 0; },
    get hint() { const c = currentCountry(); return c && onLastTry(c.id) && hints ? c.subregion : null; },
    get endedEarly() { return endedEarly; },
    get selected() { return selected && !done.has(selected) ? selected : null; },
    get stats() {
      const found = count((e) => e[1] === 'found');
      return { found, missed: log.length - found, total: order.length, remaining: order.length - log.length, firstTry: count((e) => e[1] === 'found' && e[2] === 1) };
    },
    get results() { return log.map(([id, outcome, tries]) => ({ id, outcome, tries })); },
    isComplete: complete,
    isDone: (id) => done.has(id),
    triesLeftFor: (id) => (done.has(id) ? 0 : maxTries - misses(id)),

    // The first `n` unresolved ids in round order: the flags in the tray.
    tray: (n = TRAY_SIZE) => pending().slice(0, n).map((c) => c.id),

    // Makes a tray flag the current one. → { type: 'selected', id } or { type: 'ignored' } (resolved, not in the tray, or unknown).
    select(id, n = TRAY_SIZE) {
      if (!byId.has(id) || done.has(id) || !game.tray(n).includes(id)) return { type: 'ignored' };
      selected = id;
      return { type: 'selected', id };
    },

    // The current flag was put on country `id` (`lonLat`: where, for the km). Free and ignored when `id` is missing or done.
    // → { type: 'correct', id } | { type: 'wrong', id, km, triesLeft, hint, flagId } plus { revealed: true, targetId } on the last try.
    click(id, lonLat) {
      const target = currentCountry();
      if (!target || !id || done.has(id)) return { type: 'ignored' };
      if (id === target.id) {
        resolve(id, 'found', misses(id) + 1);
        return { type: 'correct', id };
      }
      const n = misses(target.id) + 1;
      missesBy.set(target.id, n);
      const result = { type: 'wrong', id, km: lonLat ? distanceFn(lonLat, target.polygons) : null, triesLeft: maxTries - n, hint: onLastTry(target.id) && hints ? target.subregion : null, flagId: target.id };
      if (n >= maxTries) {
        resolve(target.id, 'missed', n);
        Object.assign(result, { revealed: true, targetId: target.id });
      }
      return result;
    },

    // Drag: flag `flagId` dropped on country `id`. Selects the flag first, then answers for it.
    drop(flagId, id, lonLat, n = TRAY_SIZE) {
      if (game.select(flagId, n).type !== 'selected') return { type: 'ignored' };
      return game.click(id, lonLat);
    },

    // Gives up on the current flag (the selected one, or the first in the tray). Resolved at once. → { type: 'revealed', id, reason }
    skip() {
      const target = currentCountry();
      if (!target) return { type: 'ignored' };
      resolve(target.id, 'missed', misses(target.id));
      return { type: 'revealed', id: target.id, reason: 'skipped' };
    },

    endEarly() {
      if (complete()) return { type: 'ignored' };
      const unreached = pending().map((c) => c.id);
      for (const id of unreached) resolve(id, 'unreached', 0);
      endedEarly = true;
      return { type: 'ended', unreached };
    },

    toJSON() {
      return { order: order.map((c) => c.id), log: log.map((e) => [...e]), misses: Object.fromEntries(missesBy), selected: game.selected };
    },
  };
  return game;
}
