// Export / import of the player's data: a saved game, remembered options and stats in one JSON file. Pure: no DOM, no storage,
// no clock (the date is passed in), and nothing here throws. Every imported part goes through the same checks as a value read
// from localStorage; the caller applies whole parts or none (see main.js).

import { normaliseSave } from './store.js';
import { normaliseMapPrefs } from './map-prefs.js';
import { normaliseTheme, DEFAULT_THEME } from './theme-pref.js';
import { normaliseExplorePrefs, isDefaultExplore } from './explore.js';
import { MODE_OPTIONS, MODE_LABELS, LEVEL_MODES, normaliseSettings, kindTag } from './settings.js';
import { parseStats, isBetter, hasAnyStats, HISTORY_LIMIT, STATS_VERSION } from './stats.js';
import { isObject, plural } from './util.js';

export const APP = 'geogame';
export const FILE_VERSION = 1;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export const MSG_NOT_JSON = "That file isn't valid JSON";
export const MSG_NOT_OURS = "That isn't a Geogame export";
export const MSG_VERSION = 'This file is from a different version of the game';
export const MSG_TOO_BIG = 'That file is too big to be a Geogame export (over 2 MB)';
export const MSG_NOTHING = "There's nothing usable in that file";

const pad = (n) => String(n).padStart(2, '0');

// 'geogame-2026-11-28.json' (everything) or 'geogame-game-2026-11-28.json' (saved game), by the local date.
export function exportFileName(kind, date) {
  const d = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return kind === 'game' ? `geogame-game-${d}.json` : `geogame-${d}.json`;
}

// parts: { game, prefs, map, theme, stats }, each as read from storage or null when there is none (`prefs` is the settings object, `map` the
// projection and centre, `theme` 'auto' | 'light' | 'dark', left out when 'auto').
// kind: 'everything' | 'game' (only the saved game). Parts that don't exist are left out. → the file object.
export function buildExport({ game = null, prefs = null, map = null, theme = null, explore = null, stats = null } = {}, kind, now) {
  const file = { app: APP, v: FILE_VERSION, kind: kind === 'game' ? 'game' : 'everything', exportedAt: now.toISOString() };
  if (game) file.game = game;
  if (file.kind === 'everything') {
    if (prefs) file.prefs = { settings: prefs, ...(map ? { map } : {}), ...(theme && normaliseTheme(theme) !== DEFAULT_THEME ? { theme: normaliseTheme(theme) } : {}), ...(explore && !isDefaultExplore(explore) ? { explore: normaliseExplorePrefs(explore) } : {}) };
    if (stats && hasAnyStats(stats)) file.stats = stats;
  }
  return file;
}

// Is this a save that could be loaded? The mode must be known (a missing mode is a Find game, as in an old save) and
// canRestore(save) (the same code Continue runs, as a dry run) must accept it. → null, or the reason it is left out.
function gameProblem(save, canRestore) {
  const mode = save.settings.mode;
  if (mode !== undefined && !MODE_OPTIONS.includes(mode)) return `unknown mode "${String(mode).slice(0, 30)}"`;
  let ok = false;
  try { ok = canRestore(save) === true; } catch { ok = false; }
  return ok ? null : "it can't be resumed with this version";
}

// text → { ok: false, error } or { ok: true, parts: { game?, prefs?, stats? }, left: ['saved game (reason)', …], exportedAt }.
// Each part is validated alone: a bad or unknown one is dropped and listed in `left`; the rest still import.
export function parseImport(text, { canRestore = () => true } = {}) {
  if (typeof text !== 'string') return { ok: false, error: MSG_NOT_JSON };
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) return { ok: false, error: MSG_TOO_BIG };
  let data;
  try { data = JSON.parse(text); } catch { return { ok: false, error: MSG_NOT_JSON }; }
  if (!isObject(data) || data.app !== APP) return { ok: false, error: MSG_NOT_OURS };
  if (data.v !== FILE_VERSION) return { ok: false, error: MSG_VERSION };

  const parts = {};
  const left = [];
  if (data.game !== undefined) {
    const save = normaliseSave(data.game);
    const problem = save ? gameProblem(save, canRestore) : 'not a valid save';
    if (problem) left.push(`saved game (${problem})`);
    else parts.game = save;
  }
  if (data.kind !== 'game') {
    if (data.prefs !== undefined) {
      if (isObject(data.prefs) && isObject(data.prefs.settings)) parts.prefs = { settings: normaliseSettings(data.prefs.settings), ...(isObject(data.prefs.map) ? { map: normaliseMapPrefs(data.prefs.map) } : {}), ...(data.prefs.theme !== undefined ? { theme: normaliseTheme(data.prefs.theme) } : {}), ...(data.prefs.explore !== undefined ? { explore: normaliseExplorePrefs(data.prefs.explore) } : {}) };
      else left.push('settings (not valid)');
    }
    if (data.stats !== undefined) {
      const stats = parseStats(data.stats);
      if (stats) parts.stats = stats;
      else left.push('stats (not valid)');
    }
  }
  if (!Object.keys(parts).length) return { ok: false, error: MSG_NOTHING, left };
  const when = typeof data.exportedAt === 'string' && !Number.isNaN(Date.parse(data.exportedAt)) ? data.exportedAt : null;
  return { ok: true, parts, left, exportedAt: when };
}

// A merged copy of two stats objects; neither is changed. Bests: per key the better one (a tie keeps `local`). History: the union,
// de-duplicated by date + line, newest first, at most 20. Per-country records: [seen, missed, shaky] added per mode and id.
export function mergeStats(local, imported) {
  const out = { v: STATS_VERSION, bests: { ...local.bests }, history: [], countries: {} };
  for (const [key, best] of Object.entries(imported.bests)) {
    if (!out.bests[key] || isBetter(best, out.bests[key])) out.bests[key] = { ...best };
  }
  const seen = new Set();
  for (const h of [...local.history, ...imported.history]) {
    const id = `${h.date}|${h.line}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.history.push({ ...h });
  }
  out.history.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)); // newest first; a stable sort keeps local first on ties
  out.history.length = Math.min(out.history.length, HISTORY_LIMIT);
  for (const src of [local.countries, imported.countries]) {
    for (const [mode, rec] of Object.entries(src)) {
      const dest = (out.countries[mode] ??= {});
      for (const [id, [seenN, missed, shaky]] of Object.entries(rec)) {
        const [s, m, k] = dest[id] ?? [0, 0, 0];
        dest[id] = [s + seenN, m + missed, k + shaky];
      }
    }
  }
  return out;
}

// 'Name the capital (medium), 12 of 50' / 'Find the country, review, 3 of 7': a saved game in plain words.
export function describeGame(save) {
  const s = save.settings ?? {};
  const mode = MODE_OPTIONS.includes(s.mode) ? s.mode : 'find';
  const level = LEVEL_MODES.includes(mode) && typeof s.level === 'string' ? ` (${s.level})` : '';
  const order = save.game?.order?.length ?? 0, done = save.game?.log?.length ?? 0;
  return `${MODE_LABELS[mode]}${level}${kindTag(save.kind)}, ${done} of ${order}`;
}

// The summary lines for what a file holds: ['Stats: 12 games, 5 bests', 'Saved game: Find the country, 7 of 49', 'Settings'].
export function describeImport(parts) {
  const lines = [];
  if (parts.stats) lines.push(`Stats: ${plural(parts.stats.history.length, 'game', 'games')}, ${plural(Object.keys(parts.stats.bests).length, 'best', 'bests')}`);
  if (parts.game) lines.push(`Saved game: ${describeGame(parts.game)}`);
  if (parts.prefs) lines.push('Settings');
  return lines;
}
