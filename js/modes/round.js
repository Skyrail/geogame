// Shared round core: tries, hint, log, reveal, skip, next, endEarly and saving. Pure, no DOM, no map.
// A mode (Find, Name, Pick the flag) adds how an answer is given on top of this.

import { shuffle } from '../rng.js';

export const DEFAULT_MAX_TRIES = 3;

// A new game: the countries shuffled, cut to `limit` when that is a positive integer below their number (short mode).
// `only`: a list of ids to play instead (a review round). Just those countries are asked, shuffled, and `limit` is ignored;
// the rest of `countries` stays the pool the modes draw their wrong answers from. Unknown ids are skipped.
// → { order, init }, the same shape validateRoundData gives for a saved game.
export function newRoundData(countries, { rng = Math.random, limit = null, only = null } = {}) {
  const init = { index: 0, misses: 0, phase: null, log: [] };
  if (Array.isArray(only)) {
    const wanted = new Set(only);
    return { order: shuffle(countries.filter((c) => wanted.has(c.id)), rng), init };
  }
  let order = shuffle(countries, rng);
  if (Number.isInteger(limit) && limit > 0 && limit < order.length) order = order.slice(0, limit);
  return { order, init };
}

// Found, but only after a wrong try (tries >= 2): "shaky".
export const isShaky = (r) => r.outcome === 'found' && r.tries >= 2;

// The countries worth another go, from a round's `results` (in play order): the missed ones, and the shaky ones.
// Countries that were never reached are left out. → ids.
export function reviewIds(results) {
  return results.filter((r) => r.outcome === 'missed' || isShaky(r)).map((r) => r.id);
}

// Checks saved round data against `countries`. Returns { order, init } (order as country objects) or null.
export function validateRoundData(countries, data, maxTries = DEFAULT_MAX_TRIES) {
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
  return {
    order: ids.map((id) => byId.get(id)),
    init: { index, misses, phase, log: log.map((e) => [...e]) },
  };
}

// order: country objects in play order. init: { index, misses, phase, log }.
// hintFor(target) → the hint text shown on the last try (never when there is only one try), or null for none.
export function createRound(order, init, { maxTries = DEFAULT_MAX_TRIES, onAdvance = null, hintFor = () => null } = {}) {
  let { index, misses } = init;
  let phase = init.phase ?? (order.length ? 'asking' : 'complete');
  let endedEarly = false;
  const log = init.log;                          // [id, outcome, tries], in play order
  const done = new Set(log.map((e) => e[0]));    // ids that are found or missed

  const count = (pred) => log.reduce((n, e) => n + (pred(e) ? 1 : 0), 0);

  function record(id, outcome, tries) {
    log.push([id, outcome, tries]);
    done.add(id);
  }

  function advance() {
    index++;
    misses = 0;
    phase = index >= order.length ? 'complete' : 'asking';
    if (onAdvance) onAdvance();
  }

  function reveal() {
    record(order[index].id, 'missed', misses);
    phase = 'revealed';
  }

  const onLastTry = () => maxTries > 1 && misses >= maxTries - 1;

  return {
    get current() { return phase === 'complete' ? null : order[index]; },
    get maxTries() { return maxTries; },
    get misses() { return misses; },
    get triesLeft() { return phase === 'complete' ? 0 : maxTries - misses; },
    get phase() { return phase; },
    get endedEarly() { return endedEarly; },
    get hint() { return phase !== 'complete' && onLastTry() ? hintFor(order[index]) : null; },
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
    isDone: (id) => done.has(id),

    // For modes: the current country was answered correctly. → { type: 'correct', id }
    correct() {
      const id = order[index].id;
      record(id, 'found', misses + 1);
      advance();
      return { type: 'correct', id };
    },

    // For modes: a wrong answer `id`, `km` from the target. Uses a try; on the last one the target is revealed.
    // → { type: 'wrong', id, km, triesLeft, hint } plus { revealed: true, targetId } when it was the last try.
    miss(id, km) {
      const target = order[index];
      misses++;
      const result = { type: 'wrong', id, km, triesLeft: maxTries - misses, hint: onLastTry() ? hintFor(target) : null };
      if (misses >= maxTries) {
        reveal();
        Object.assign(result, { revealed: true, targetId: target.id });
      }
      return result;
    },

    skip() {
      if (phase !== 'asking') return { type: 'ignored' };
      const id = order[index].id;
      reveal();
      return { type: 'revealed', id, reason: 'skipped' };
    },

    // The country's time ran out: revealed as missed, as after the last wrong try. The tries already used are kept (at least 1, so
    // a time-out with no wrong answers reads as missed, not skipped). Only while asking. → { type: 'revealed', id, reason: 'timeout' }
    timeout() {
      if (phase !== 'asking') return { type: 'ignored' };
      const id = order[index].id;
      record(id, 'missed', Math.max(misses, 1));
      phase = 'revealed';
      return { type: 'revealed', id, reason: 'timeout' };
    },

    next() {
      if (phase !== 'revealed') return { type: 'ignored' };
      advance();
      return { type: 'next', id: phase === 'complete' ? null : order[index].id, complete: phase === 'complete' };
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
}

// A new object with all of `round`'s members (getters stay live) plus `extras`.
// Pass a getter in `extras` to override one; modes use this to add their own answer methods.
export function extendRound(round, extras) {
  return Object.defineProperties({}, {
    ...Object.getOwnPropertyDescriptors(round),
    ...Object.getOwnPropertyDescriptors(extras),
  });
}
