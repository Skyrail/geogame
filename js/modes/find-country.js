// "Find the country": pure game logic. No DOM and no map calls; the shell turns results into colours and text.

import { distanceToBorderKm } from '../geo/distance.js';
import { shuffle } from '../rng.js';

export const DEFAULT_MAX_TRIES = 3;

// `limit`: a positive integer below countries.length keeps only the first `limit` of the shuffled countries (short mode).
export function createFindCountry(countries, { rng = Math.random, limit = null, ...opts } = {}) {
  let order = shuffle(countries, rng);
  if (Number.isInteger(limit) && limit > 0 && limit < order.length) order = order.slice(0, limit);
  return buildGame(order, { index: 0, misses: 0, phase: null, log: [] }, opts);
}

// Rebuilds a game from game.toJSON() data, or returns null if the data doesn't fit these countries.
// `order` may be any subset of the countries (e.g. a short or regional game).
export function restoreFindCountry(countries, data, { maxTries = DEFAULT_MAX_TRIES, ...opts } = {}) {
  if (!data || typeof data !== 'object') return null;
  const { order: ids, index, misses, phase, log } = data;
  const byId = new Map(countries.map((c) => [c.id, c]));
  if (!Array.isArray(ids) || ids.length === 0 || new Set(ids).size !== ids.length) return null;
  if (!ids.every((id) => typeof id === 'string' && byId.has(id))) return null;
  if (!Number.isInteger(index) || index < 0 || index >= ids.length) return null;
  if (phase !== 'asking' && phase !== 'revealed') return null;
  // A revealed country has used all its tries (or fewer, if skipped); an asking one has at least one left.
  if (!Number.isInteger(misses) || misses < 0 || misses > maxTries || (phase === 'asking' && misses === maxTries)) return null;
  const logged = phase === 'revealed' ? index + 1 : index;
  if (!Array.isArray(log) || log.length !== logged) return null;
  const okEntry = (e, i) => Array.isArray(e) && e[0] === ids[i] && Number.isInteger(e[2]) && e[2] >= 0
    && (e[1] === 'found' ? e[2] >= 1 : e[1] === 'missed');
  if (!log.every(okEntry)) return null;
  if (phase === 'revealed' && log[index][1] !== 'missed') return null;
  return buildGame(ids.map((id) => byId.get(id)), { index, misses, phase, log: log.map((e) => [...e]) }, { ...opts, maxTries });
}

// `hints: false` turns the subregion hint off (a region where every country shares one subregion has nothing to tell apart).
function buildGame(order, init, { distanceFn = distanceToBorderKm, maxTries = DEFAULT_MAX_TRIES, hints = true } = {}) {
  // The subregion hint shows on the last try (after maxTries − 1 misses), never when there is only one try.
  const hintAfter = maxTries > 1 ? maxTries - 1 : Infinity;
  let { index, misses } = init;
  let phase = init.phase ?? (order.length ? 'asking' : 'complete');
  let endedEarly = false;
  const log = init.log;                          // [id, outcome, tries], in play order
  const done = new Set(log.map((e) => e[0]));    // ids that are found or missed

  const current = () => (phase === 'complete' ? null : order[index]);
  const count = (pred) => log.reduce((n, e) => n + (pred(e) ? 1 : 0), 0);

  function record(id, outcome, tries) {
    log.push([id, outcome, tries]);
    done.add(id);
  }

  function advance() {
    index++;
    misses = 0;
    phase = index >= order.length ? 'complete' : 'asking';
  }

  function reveal() {
    record(order[index].id, 'missed', misses);
    phase = 'revealed';
  }

  const game = {
    get current() { return current(); },
    get maxTries() { return maxTries; },
    get triesLeft() { return phase === 'complete' ? 0 : maxTries - misses; },
    get hint() { return hints && phase !== 'complete' && misses >= hintAfter ? order[index].subregion : null; },
    get phase() { return phase; },
    get endedEarly() { return endedEarly; },
    get stats() {
      const found = count((e) => e[1] === 'found');
      const missed = log.length - found;
      return {
        found, missed, total: order.length, remaining: order.length - log.length,
        firstTry: count((e) => e[1] === 'found' && e[2] === 1),
      };
    },
    get results() { return log.map(([id, outcome, tries]) => ({ id, outcome, tries })); },
    isComplete: () => phase === 'complete',

    click(id, lonLat) {
      if (phase !== 'asking' || !id || done.has(id)) return { type: 'ignored' };
      const target = order[index];
      if (id === target.id) {
        record(id, 'found', misses + 1);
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

    // Ends the game now: the current country (unless already revealed) and all later ones are 'unreached'.
    endEarly() {
      if (phase !== 'asking' && phase !== 'revealed') return { type: 'ignored' };
      const unreached = order.slice(phase === 'revealed' ? index + 1 : index).map((c) => c.id);
      for (const id of unreached) record(id, 'unreached', 0);
      index = order.length;
      misses = 0;
      phase = 'complete';
      endedEarly = true;
      return { type: 'ended', unreached };
    },

    toJSON() {
      return { order: order.map((c) => c.id), index, misses, phase, log: log.map((e) => [...e]) };
    },
  };
  return game;
}
