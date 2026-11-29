// Personal bests, game history and the per-country record. Pure: no DOM, no storage (store.js keeps the data).
//
// Shape (geogame.v1.stats): { v: 1, bests: { [bestKey]: best }, history: [entry, …] (newest first, at most 20),
//   countries: { [mode]: { [countryId]: [seen, missed, shaky] } } }.

import { LEVEL_MODES, hasCountdown, isAnyOrder } from './settings.js';
import { isShaky } from './modes/round.js';
import { formatTime } from './timer.js';
import { isObject } from './util.js';

export const STATS_VERSION = 1;
export const HISTORY_LIMIT = 20;
export const WEAKEST_COUNT = 10;

// Is there anything recorded at all (a best, a game in the history, or a per-country record)?
export const hasAnyStats = (s) => Object.keys(s.bests).length > 0 || s.history.length > 0 || Object.keys(s.countries).length > 0;

export const emptyStats = () => ({ v: STATS_VERSION, bests: {}, history: [], countries: {} });

// The set of options a best belongs to: 'name|hard|europe|all|3', 'find|-|world|20|1'. The game timer isn't part of it, but a
// countdown per country is, as a last segment only when on: 'name|hard|europe|all|3|t20' (so existing keys are unchanged). Find with the flag hint on ends in '|fh' (after any 't…'), and Name the country in any order in '|ao' (after those).
// `poolSize` is how many countries the region has: a count at or above it is a full game, 'all'.
export function bestKey({ mode, level, region, count, maxTries, countdown = 0, flagHint = false, anyOrder = false }, poolSize) {
  if (!hasCountdown({ mode, anyOrder })) countdown = 0; // Match the flags and any-order games ignore the countdown
  const lvl = LEVEL_MODES.includes(mode) ? level : '-';
  const n = count === null || count === undefined || count >= poolSize ? 'all' : String(count);
  return [mode, lvl, region ?? 'world', n, maxTries, ...(countdown > 0 ? [`t${countdown}`] : []), ...(flagHint && mode === 'find' ? ['fh'] : []), ...(isAnyOrder({ mode, anyOrder }) ? ['ao'] : [])].join('|'); // timed games have their own bests
}

// Is result `a` better than the standing best `b` (null: none yet)? More found; then more first-try; then a time beats no
// time and a faster time beats a slower one. Still tied: not better, so the old best stays.
export function isBetter(a, b) {
  if (!b) return true;
  if (a.found !== b.found) return a.found > b.found;
  if (a.firstTry !== b.firstTry) return a.firstTry > b.firstTry;
  if (a.timeMs == null) return false;
  return b.timeMs == null || a.timeMs < b.timeMs;
}

// summary: { mode, level, region, count, maxTries, poolSize, kind ('game' | 'review' | 'practice'), endedEarly, found, total,
//   firstTry, missed, timeMs (null: timer off), line, results ([{ id, outcome, tries }]), date (ISO string) }.
// → { stats, newBest }: a new stats object (the input is untouched). Only a finished normal game can set a best; every game
// goes in the history; every found or missed country goes in the per-country record (reviews and practice included).
export function recordGame(stats, summary) {
  const s = summary;
  const out = { v: STATS_VERSION, bests: { ...stats.bests }, history: [...stats.history], countries: {} };
  for (const [mode, rec] of Object.entries(stats.countries)) out.countries[mode] = { ...rec };

  const result = { found: s.found, total: s.total, firstTry: s.firstTry, timeMs: s.timeMs ?? null };
  let newBest = false;
  if (s.kind === 'game' && !s.endedEarly) {
    const key = bestKey(s, s.poolSize);
    if (isBetter(result, out.bests[key])) {
      out.bests[key] = { ...result, date: s.date, line: s.line };
      newBest = true;
    }
  }

  out.history.unshift({
    date: s.date, line: s.line, mode: s.mode, kind: s.kind, found: s.found, total: s.total, firstTry: s.firstTry,
    missed: s.missed, timeMs: result.timeMs, endedEarly: !!s.endedEarly, best: newBest,
  });
  out.history.length = Math.min(out.history.length, HISTORY_LIMIT);

  const rec = (out.countries[s.mode] ??= {});
  for (const r of s.results) {
    if (r.outcome === 'unreached') continue;
    const [seen, missed, shaky] = rec[r.id] ?? [0, 0, 0];
    rec[r.id] = [seen + 1, missed + (r.outcome === 'missed' ? 1 : 0), shaky + (isShaky(r) ? 1 : 0)];
  }
  return { stats: out, newBest };
}

// The countries to practise: in `mode`, among `poolIds` (the selected region), with a miss or a shaky find on record.
// Score (missed + 0.5 × shaky) / seen, highest first; ties → more seen, then name (`nameOf(id)`, default the id).
// → [{ id, seen, missed, shaky }], at most `n`.
export function weakest(stats, mode, poolIds, n = WEAKEST_COUNT, nameOf = (id) => id) {
  const rec = stats.countries[mode] ?? {};
  const score = ({ seen, missed, shaky }) => (missed + 0.5 * shaky) / seen;
  return [...poolIds]
    .filter((id) => Object.hasOwn(rec, id) && rec[id][1] + rec[id][2] > 0)
    .map((id) => ({ id, seen: rec[id][0], missed: rec[id][1], shaky: rec[id][2] }))
    .sort((a, b) => score(b) - score(a) || b.seen - a.seen || nameOf(a.id).localeCompare(nameOf(b.id), 'en'))
    .slice(0, n);
}

// '47 / 49 · 41 first try · 12:03'; no time when the game had no timer.
export function formatBest({ found, total, firstTry, timeMs }) {
  return [`${found} / ${total}`, `${firstTry} first try`, ...(timeMs == null ? [] : [formatTime(timeMs)])].join(' · ');
}

// '28 Nov, 18:15'. Takes a Date or an ISO string; `timeZone` is for tests (default: the viewer's own).
export function formatDate(date, timeZone) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone }).format(d);
}

const isCount = (x) => Number.isInteger(x) && x >= 0;
const validBest = (b) => isObject(b) && isCount(b.found) && isCount(b.total) && isCount(b.firstTry) && (b.timeMs === null || (Number.isFinite(b.timeMs) && b.timeMs >= 0));
const validEntry = (e) => isObject(e) && validBest({ ...e, timeMs: e.timeMs ?? null }) && typeof e.date === 'string' && typeof e.line === 'string' && typeof e.mode === 'string' && typeof e.kind === 'string' && typeof e.endedEarly === 'boolean' && typeof e.best === 'boolean' && isCount(e.missed);
const validRecord = (r) => Array.isArray(r) && r.length === 3 && r.every(isCount) && r[0] >= 1;

// Anything → a valid stats object, or null when it isn't one (wrong version or shape: the caller starts fresh).
export function parseStats(raw) {
  if (!isObject(raw) || raw.v !== STATS_VERSION) return null;
  const { bests, history, countries } = raw;
  if (!isObject(bests) || !Object.values(bests).every((b) => validBest(b) && typeof b.line === 'string' && typeof b.date === 'string')) return null;
  if (!Array.isArray(history) || history.length > HISTORY_LIMIT || !history.every(validEntry)) return null;
  if (!isObject(countries) || !Object.values(countries).every((m) => isObject(m) && Object.values(m).every(validRecord))) return null;
  return { v: STATS_VERSION, bests, history, countries };
}
