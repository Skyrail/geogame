// One in-progress game, and the last-chosen options ("prefs"), in localStorage. Versioned and never throws
// (private mode, quota, bad JSON). Checking the game against the country data is restoreFindCountry's job, not this module's.

import { normaliseSettings } from './settings.js';
import { normaliseTheme, DEFAULT_THEME } from './theme-pref.js';
import { DEFAULT_MAP, normaliseMapPrefs } from './map-prefs.js';
import { normaliseExplorePrefs, isDefaultExplore } from './explore.js';
import { emptyStats, parseStats, hasAnyStats } from './stats.js';
import { isObject } from './util.js';

export const KEY = 'geogame.v1.game';
export const PREFS_KEY = 'geogame.v1.prefs';
export const STATS_KEY = 'geogame.v1.stats';
const VERSION = 1;
// What a saved game is. Optional in the save (a save without it is a 'game'); a small list, not a boolean: M11 adds 'practice'.
export const KINDS = ['game', 'review', 'practice'];

function defaultStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; } // access itself can throw
}

function removeKey(storage, key) {
  try { storage?.removeItem(key); } catch { /* ignore */ }
}

// Reads `key` as JSON and checks it with parse(data) → the value, or null when it isn't valid. Nothing stored (or storage that
// can't be read) gives fallback(); bad JSON or a value parse rejects is also dropped from storage.
function readKey(storage, key, parse, fallback) {
  let raw;
  try { raw = storage?.getItem(key); } catch { return fallback(); }
  if (raw == null) return fallback();
  let value = null;
  try { value = parse(JSON.parse(raw)); } catch { /* bad JSON */ }
  if (value == null) { removeKey(storage, key); return fallback(); }
  return value;
}

// → true, or false when storage refused the write (full or blocked).
function writeKey(storage, key, value) {
  try {
    storage?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// The map prefs and the theme are written only when they are not the defaults, so a record without them is exactly as it was before M17 / M20.
function prefsValue(settings, map = null, theme = DEFAULT_THEME, explore = null) {
  const m = normaliseMapPrefs(map);
  const t = normaliseTheme(theme);
  const value = { v: VERSION, settings: normaliseSettings(settings) };
  if (m.projection !== DEFAULT_MAP.projection || m.centre !== DEFAULT_MAP.centre || m.terrain) value.map = m;
  if (t !== DEFAULT_THEME) value.theme = t;
  if (explore && !isDefaultExplore(explore)) value.explore = normaliseExplorePrefs(explore); // Explore's own options (M22), only when not the defaults
  return value;
}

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
  return readKey(storage, KEY, normaliseSave, () => null);
}

// A review is saved with kind: 'review' and its round number, a practice game with kind: 'practice'; a normal game without either field.
export function saveGame({ seed = null, settings = {}, elapsedMs = 0, game, kind = 'game', round = null, countdownMs = null }, storage = defaultStorage()) {
  const value = { v: VERSION, savedAt: new Date().toISOString(), seed, settings, elapsedMs, game };
  if (Number.isFinite(countdownMs) && countdownMs >= 0) value.countdownMs = Math.round(countdownMs); // the time left for the current country
  if (kind === 'review') Object.assign(value, { kind, round: Number.isInteger(round) && round >= 1 ? round : 1 });
  else if (kind === 'practice') value.kind = kind;
  return writeKey(storage, KEY, value);
}

export function clearGame(storage = defaultStorage()) {
  removeKey(storage, KEY);
}

// The last-chosen game options, kept apart from the game save. Always a complete, valid settings object.
export function loadPrefs(storage = defaultStorage()) {
  const parse = (data) => (isObject(data) && data.v === VERSION ? normaliseSettings(data.settings) : null);
  return readKey(storage, PREFS_KEY, parse, () => normaliseSettings(null));
}

// The map prefs (projection and centre country) live in the same record, as `map`. Always a valid { projection, centre }.
export function loadMapPrefs(storage = defaultStorage()) {
  const parse = (data) => (isObject(data) && data.v === VERSION ? normaliseMapPrefs(data.map) : null);
  return readKey(storage, PREFS_KEY, parse, () => normaliseMapPrefs(null));
}

// The theme pref ('auto' | 'light' | 'dark') lives in the same record, as `theme` (absent = 'auto').
export function loadThemePref(storage = defaultStorage()) {
  const parse = (data) => (isObject(data) && data.v === VERSION ? normaliseTheme(data.theme) : null);
  return readKey(storage, PREFS_KEY, parse, () => DEFAULT_THEME);
}

// Explore's options (M22) live in the same record, as `explore` (absent = the defaults).
export function loadExplorePrefs(storage = defaultStorage()) {
  const parse = (data) => (isObject(data) && data.v === VERSION ? normaliseExplorePrefs(data.explore) : null);
  return readKey(storage, PREFS_KEY, parse, () => normaliseExplorePrefs(null));
}

// Each save keeps the other parts of the record as they are.
export function savePrefs(settings, storage = defaultStorage()) {
  return writeKey(storage, PREFS_KEY, prefsValue(settings, loadMapPrefs(storage), loadThemePref(storage), loadExplorePrefs(storage)));
}

export function saveMapPrefs(map, storage = defaultStorage()) {
  return writeKey(storage, PREFS_KEY, prefsValue(loadPrefs(storage), map, loadThemePref(storage), loadExplorePrefs(storage)));
}

export function saveThemePref(theme, storage = defaultStorage()) {
  return writeKey(storage, PREFS_KEY, prefsValue(loadPrefs(storage), loadMapPrefs(storage), theme, loadExplorePrefs(storage)));
}

export function saveExplorePrefs(explore, storage = defaultStorage()) {
  return writeKey(storage, PREFS_KEY, prefsValue(loadPrefs(storage), loadMapPrefs(storage), loadThemePref(storage), explore));
}

// Bests, history and the per-country record (see stats.js), in their own key; written only when a game ends. Always a valid
// stats object: missing data is empty, and bad JSON, a wrong version or a bad shape is dropped and starts fresh.
export function loadStats(storage = defaultStorage()) {
  return readKey(storage, STATS_KEY, parseStats, emptyStats);
}

export function saveStats(stats, storage = defaultStorage()) {
  return writeKey(storage, STATS_KEY, stats);
}

export function clearStats(storage = defaultStorage()) {
  removeKey(storage, STATS_KEY);
}

// What an export holds, read from storage now: { game (the checked save or null), prefs (the settings), map (the map prefs), theme, stats (or null when none) }.
export function readExportParts(storage = defaultStorage()) {
  const stats = loadStats(storage);
  return { game: loadGame(storage), prefs: loadPrefs(storage), map: loadMapPrefs(storage), theme: loadThemePref(storage), explore: loadExplorePrefs(storage), stats: hasAnyStats(stats) ? stats : null };
}

// Writes imported parts: { game (a checked save), settings (a normalised settings object), stats }, each optional. All or nothing:
// if any write is refused (storage full or blocked) the three keys are put back as they were and false is returned. Never throws.
export function applyImport({ game = null, settings = null, map = null, theme = null, explore = null, stats = null } = {}, storage = defaultStorage()) {
  if (!storage) return false;
  const keys = [KEY, PREFS_KEY, STATS_KEY];
  let before;
  try { before = keys.map((k) => storage.getItem(k)); } catch { return false; }
  try {
    if (stats) storage.setItem(STATS_KEY, JSON.stringify(stats));
    // A file from before the map prefs (or the theme) has none: the ones here stay.
    if (settings || map || theme || explore) storage.setItem(PREFS_KEY, JSON.stringify(prefsValue(settings ?? loadPrefs(storage), map ?? loadMapPrefs(storage), theme ?? loadThemePref(storage), explore ?? loadExplorePrefs(storage))));
    if (game) storage.setItem(KEY, JSON.stringify(game));
    return true;
  } catch {
    keys.forEach((k, i) => { try { if (before[i] == null) storage.removeItem(k); else storage.setItem(k, before[i]); } catch { /* nothing more to do */ } });
    return false;
  }
}
