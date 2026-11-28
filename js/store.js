// One in-progress game in localStorage. Versioned and never throws (private mode, quota, bad JSON).
// Checking the game against the country data is restoreFindCountry's job, not this module's.

export const KEY = 'geogame.v1.game';
const VERSION = 1;

function defaultStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; } // access itself can throw
}

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

function remove(storage) {
  try { storage?.removeItem(KEY); } catch { /* ignore */ }
}

// → { v, savedAt, seed, settings, elapsedMs, game } or null.
export function loadGame(storage = defaultStorage()) {
  let raw;
  try { raw = storage?.getItem(KEY); } catch { return null; }
  if (raw == null) return null;
  let data;
  try { data = JSON.parse(raw); } catch { remove(storage); return null; }
  if (!isObject(data) || data.v !== VERSION || !isObject(data.game)) { remove(storage); return null; }
  return {
    ...data,
    settings: isObject(data.settings) ? data.settings : {},
    elapsedMs: Number.isFinite(data.elapsedMs) && data.elapsedMs >= 0 ? data.elapsedMs : 0,
  };
}

export function saveGame({ seed = null, settings = {}, elapsedMs = 0, game }, storage = defaultStorage()) {
  const value = { v: VERSION, savedAt: new Date().toISOString(), seed, settings, elapsedMs, game };
  try {
    storage?.setItem(KEY, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function clearGame(storage = defaultStorage()) {
  remove(storage);
}
