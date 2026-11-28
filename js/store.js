// One in-progress game, and the last-chosen options ("prefs"), in localStorage. Versioned and never throws
// (private mode, quota, bad JSON). Checking the game against the country data is restoreFindCountry's job, not this module's.

import { normaliseSettings } from './settings.js';
import { emptyStats, parseStats, hasAnyStats } from './stats.js';

export const KEY = 'geogame.v1.game';
export const PREFS_KEY = 'geogame.v1.prefs';
export const STATS_KEY = 'geogame.v1.stats';
const VERSION = 1;
// What a saved game is. Optional in the save (a save without it is a 'game'); a small list, not a boolean: M11 adds 'practice'.
export const KINDS = ['game', 'review', 'practice'];

function defaultStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; } // access itself can throw
}

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

function removeKey(storage, key) {
  try { storage?.removeItem(key); } catch { /* ignore */ }
}

const remove = (storage) => removeKey(storage, KEY);

// Pure: any parsed value → a checked save { v, savedAt, seed, settings, elapsedMs, game, kind, round }, or null when it isn't one.
// `kind` is 'game' unless the save says 'review' with a valid `round` (an integer >= 1, the review's number) or 'practice'
// (no round); anything else is a normal game, and `round` is then null. Shared by loadGame and the importer (transfer.js).
export function normaliseSave(data) {
  if (!isObject(data) || data.v !== VERSION || !isObject(data.game)) return null;
  const review = data.kind === 'review' && Number.isInteger(data.round) && data.round >= 1;
  // countdownMs: the time left for the current country in a timed game. Valid only within the game's own countdown (0..total);
  // anything else (or a save from before timed rounds) is null, and Continue starts that country's full countdown.
  const total = normaliseSettings(isObject(data.settings) ? data.settings : {}).countdown * 1000;
  const countdownMs = total > 0 && Number.isFinite(data.countdownMs) && data.countdownMs >= 0 && data.countdownMs <= total ? data.countdownMs : null;
  return {
    ...data,
    countdownMs,
    kind: review ? 'review' : data.kind === 'practice' ? 'practice' : 'game',
    round: review ? data.round : null,
    settings: isObject(data.settings) ? data.settings : {},
    elapsedMs: Number.isFinite(data.elapsedMs) && data.elapsedMs >= 0 ? data.elapsedMs : 0,
  };
}

// → the checked save (see normaliseSave) or null. A save that isn't one is dropped from storage.
export function loadGame(storage = defaultStorage()) {
  let raw;
  try { raw = storage?.getItem(KEY); } catch { return null; }
  if (raw == null) return null;
  let data;
  try { data = JSON.parse(raw); } catch { remove(storage); return null; }
  const save = normaliseSave(data);
  if (!save) remove(storage);
  return save;
}

// A review is saved with kind: 'review' and its round number, a practice game with kind: 'practice'; a normal game without either field.
export function saveGame({ seed = null, settings = {}, elapsedMs = 0, game, kind = 'game', round = null, countdownMs = null }, storage = defaultStorage()) {
  const value = { v: VERSION, savedAt: new Date().toISOString(), seed, settings, elapsedMs, game };
  if (Number.isFinite(countdownMs) && countdownMs >= 0) value.countdownMs = Math.round(countdownMs); // the time left for the current country
  if (kind === 'review') Object.assign(value, { kind, round: Number.isInteger(round) && round >= 1 ? round : 1 });
  else if (kind === 'practice') value.kind = kind;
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

// The last-chosen game options, kept apart from the game save. Always a complete, valid settings object.
export function loadPrefs(storage = defaultStorage()) {
  let raw;
  try { raw = storage?.getItem(PREFS_KEY); } catch { return normaliseSettings(null); }
  if (raw == null) return normaliseSettings(null);
  let data;
  try { data = JSON.parse(raw); } catch { removeKey(storage, PREFS_KEY); return normaliseSettings(null); }
  if (!isObject(data) || data.v !== VERSION) { removeKey(storage, PREFS_KEY); return normaliseSettings(null); }
  return normaliseSettings(data.settings);
}

export function savePrefs(settings, storage = defaultStorage()) {
  try {
    storage?.setItem(PREFS_KEY, JSON.stringify({ v: VERSION, settings: normaliseSettings(settings) }));
    return true;
  } catch {
    return false;
  }
}

// Bests, history and the per-country record (see stats.js), in their own key; written only when a game ends. Always a valid
// stats object: missing data is empty, and bad JSON, a wrong version or a bad shape is dropped and starts fresh.
export function loadStats(storage = defaultStorage()) {
  let raw;
  try { raw = storage?.getItem(STATS_KEY); } catch { return emptyStats(); }
  if (raw == null) return emptyStats();
  let data = null;
  try { data = parseStats(JSON.parse(raw)); } catch { /* bad JSON */ }
  if (!data) { removeKey(storage, STATS_KEY); return emptyStats(); }
  return data;
}

export function saveStats(stats, storage = defaultStorage()) {
  try {
    storage?.setItem(STATS_KEY, JSON.stringify(stats));
    return true;
  } catch {
    return false;
  }
}

export function clearStats(storage = defaultStorage()) {
  removeKey(storage, STATS_KEY);
}

// What an export holds, read from storage now: { game (the checked save or null), prefs (the settings), stats (or null when none) }.
export function readExportParts(storage = defaultStorage()) {
  const stats = loadStats(storage);
  return { game: loadGame(storage), prefs: loadPrefs(storage), stats: hasAnyStats(stats) ? stats : null };
}

// Writes imported parts: { game (a checked save), settings (a normalised settings object), stats }, each optional. All or nothing:
// if any write is refused (storage full or blocked) the three keys are put back as they were and false is returned. Never throws.
export function applyImport({ game = null, settings = null, stats = null } = {}, storage = defaultStorage()) {
  if (!storage) return false;
  const keys = [KEY, PREFS_KEY, STATS_KEY];
  let before;
  try { before = keys.map((k) => storage.getItem(k)); } catch { return false; }
  try {
    if (stats) storage.setItem(STATS_KEY, JSON.stringify(stats));
    if (settings) storage.setItem(PREFS_KEY, JSON.stringify({ v: VERSION, settings: normaliseSettings(settings) }));
    if (game) storage.setItem(KEY, JSON.stringify(game));
    return true;
  } catch {
    keys.forEach((k, i) => { try { if (before[i] == null) storage.removeItem(k); else storage.setItem(k, before[i]); } catch { /* nothing more to do */ } });
    return false;
  }
}
