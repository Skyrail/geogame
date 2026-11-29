// The player-chosen round core: the player picks which country is "current" (the selected one), rather than the round moving on by
// itself. Pure game logic: no DOM, no map calls. Match the flags builds its tray on top of this; Name the country's any-order game
// (M21) builds its choices and answers on top of it.
//
// It has the same surface the shell uses as round.js (current, stats, results, isComplete, endEarly, toJSON, …), but no Next:
//  - Each country keeps its own tries. A wrong answer for the selected country costs it one try; the last one reveals it (missed).
//  - A revealed or skipped country is resolved at once, and the selection clears when its country is resolved.
//  - `fallback`: with nothing selected, `current` is the first unresolved country (Match the flags), or null (Name, any order).
//  - The log is in the order countries were resolved.

import { newRoundData, DEFAULT_MAX_TRIES } from './round.js';

export { DEFAULT_MAX_TRIES };

// A new game's shuffled order and empty state (see newRoundData for `limit` and `only`). → { order, init }
export function newPickData(countries, { rng, limit, only } = {}) {
  const { order } = newRoundData(countries, { rng, limit, only });
  return { order, init: { log: [], misses: {}, selected: null } };
}

// Checks saved data against `countries`. → { order (country objects), init: { log, misses, selected } } or null.
// `misses` holds only unresolved countries that have some tries used but not all.
export function validatePickData(countries, data, maxTries = DEFAULT_MAX_TRIES) {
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
    if (!inOrder.has(id) || seen.has(id) || !Number.isInteger(n) || n < 1 || n >= maxTries) return null; // only pending countries with tries left
  }
  if (selected !== null && selected !== undefined && (!inOrder.has(selected) || seen.has(selected))) return null;
  if (seen.size >= ids.length && log.length < ids.length) return null;
  return { order: ids.map((id) => byId.get(id)), init: { log: log.map((e) => [...e]), misses: { ...misses }, selected: selected ?? null } };
}

// order: country objects in round order. init: { log, misses, selected }.
// hintFor(country) → the last-try hint text (never with a single try), or null for none.
export function createPickRound(order, init, { maxTries = DEFAULT_MAX_TRIES, hintFor = () => null, fallback = false } = {}) {
  const log = init.log;                                   // [id, outcome, tries], in the order they were resolved
  const done = new Set(log.map((e) => e[0]));
  const missesBy = new Map(Object.entries(init.misses));  // pending id → wrong tries used
  let selected = init.selected ?? null;
  let endedEarly = false;
  const byId = new Map(order.map((c) => [c.id, c]));

  const pending = () => order.filter((c) => !done.has(c.id));
  const complete = () => done.size >= order.length;
  const currentCountry = () => {
    if (complete()) return null;
    return (selected && !done.has(selected) ? byId.get(selected) : null) ?? (fallback ? pending()[0] : null);
  };
  const misses = (id) => missesBy.get(id) ?? 0;
  const count = (pred) => log.reduce((n, e) => n + (pred(e) ? 1 : 0), 0);
  const onLastTry = (id) => maxTries > 1 && misses(id) >= maxTries - 1;
  const hintOf = (c) => (c && onLastTry(c.id) ? hintFor(c) : null);

  function resolve(id, outcome, tries) {
    log.push([id, outcome, tries]);
    done.add(id);
    missesBy.delete(id);
    if (selected === id) selected = null;
  }

  return {
    get phase() { return complete() ? 'complete' : 'asking'; },
    get current() { return currentCountry(); },
    get maxTries() { return maxTries; },
    get misses() { const c = currentCountry(); return c ? misses(c.id) : 0; },
    get triesLeft() { const c = currentCountry(); return c ? maxTries - misses(c.id) : 0; },
    get hint() { return hintOf(currentCountry()); },
    get endedEarly() { return endedEarly; },
    get selected() { return selected && !done.has(selected) ? selected : null; },
    get stats() {
      const found = count((e) => e[1] === 'found');
      return { found, missed: log.length - found, total: order.length, remaining: order.length - log.length, firstTry: count((e) => e[1] === 'found' && e[2] === 1) };
    },
    get results() { return log.map(([id, outcome, tries]) => ({ id, outcome, tries })); },
    isComplete: complete,
    isDone: (id) => done.has(id),
    isInGame: (id) => byId.has(id),
    triesLeftFor: (id) => (done.has(id) ? 0 : maxTries - misses(id)),
    pending: () => pending(),                 // the unresolved countries, in round order
    pendingIds: () => pending().map((c) => c.id),

    // Makes `id` the selected country. false when it is unknown or already resolved.
    select(id) {
      if (!byId.has(id) || done.has(id)) return false;
      selected = id;
      return true;
    },

    // The current country was answered correctly. → { type: 'correct', id }, or { type: 'ignored' } with no current country.
    correct() {
      const target = currentCountry();
      if (!target) return { type: 'ignored' };
      resolve(target.id, 'found', misses(target.id) + 1);
      return { type: 'correct', id: target.id };
    },

    // A wrong answer `id` for the current country, `km` away. Costs a try; the last one reveals it (resolved as missed).
    // → { type: 'wrong', id, km, triesLeft, hint } plus { revealed: true, targetId } on the last try.
    miss(id, km) {
      const target = currentCountry();
      if (!target) return { type: 'ignored' };
      const n = misses(target.id) + 1;
      missesBy.set(target.id, n);
      const result = { type: 'wrong', id, km, triesLeft: maxTries - n, hint: hintOf(target) };
      if (n >= maxTries) {
        resolve(target.id, 'missed', n);
        Object.assign(result, { revealed: true, targetId: target.id });
      }
      return result;
    },

    // Gives up on the current country. Resolved at once. → { type: 'revealed', id, reason: 'skipped' }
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
      return { order: order.map((c) => c.id), log: log.map((e) => [...e]), misses: Object.fromEntries(missesBy), selected: selected && !done.has(selected) ? selected : null };
    },
  };
}
