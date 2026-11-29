// What the setup dock and the topic overlay say about the settings. Pure, no DOM.

import { settingsRows } from './ui/game-panel.js';
import { LEVEL_LABELS, ORDER_LABELS, hasCountdown, TOPICS, topicOf, modeInfo, kindTag } from './settings.js';
import { isBetter } from './stats.js';
import { regionLabel } from './regions.js';
import { plural } from './util.js';

// Which settings rows the dock shows for a mode, in order. Same rules as ever: Level in the LEVEL_MODES, Flag hint in Find only,
// no per-country countdown in Match the flags. Clock is always there (the stopwatch), Help only when it has something to hold.
// Order (who picks the next country) is Name the country's only.
export function dockRows(mode, anyOrder = false) {
  const r = settingsRows(mode, anyOrder);
  return ['region', 'count', 'maxTries', ...(r.level ? ['level'] : []), ...(mode === 'name' ? ['order'] : []), 'clock', ...(r.flags || r.names || r.flagHint ? ['help'] : [])];
}

export const ROW_LABELS = { region: 'Region', count: 'Countries', maxTries: 'Tries', level: 'Level', order: 'Order', clock: 'Clock', help: 'Help' };

// The Clock row: 'Off', 'Stopwatch', '20 s each' or 'Stopwatch · 20 s each'.
export function clockSummary({ mode, timer, countdown, anyOrder = false }) {
  const parts = [...(timer ? ['Stopwatch'] : []), ...(countdown > 0 && hasCountdown({ mode, anyOrder }) ? [`${countdown} s each`] : [])];
  return parts.length ? parts.join(' · ') : 'Off';
}

// The Help row: what is on, 'Flags · Names · Flag hint', or 'Off'.
export function helpSummary({ mode, showFlags, showNames, flagHint }) {
  const r = settingsRows(mode);
  const on = [...(r.flags && showFlags ? ['Flags'] : []), ...(r.names && showNames ? ['Names'] : []), ...(r.flagHint && flagHint ? ['Flag hint'] : [])];
  return on.length ? on.join(' · ') : 'Off';
}

// A row's value as shown beside its label. `counts`: region id → countries in it (null = World via `total`).
export function rowValue(key, s, { counts = new Map(), total = 0 } = {}) {
  const pool = counts.get(s.region) ?? total;
  switch (key) {
    case 'region': return regionLabel(s.region);
    case 'count': return s.count === null || s.count >= pool ? `All ${pool}` : String(s.count);
    case 'maxTries': return String(s.maxTries);
    case 'level': return LEVEL_LABELS[s.level];
    case 'order': return ORDER_LABELS[s.anyOrder ? 'you' : 'game'];
    case 'clock': return clockSummary(s);
    case 'help': return helpSummary(s);
    default: return '';
  }
}

// The preview label on the map while setting up: 'Europe · 49 countries'.
export const regionPreviewLabel = (region, n) => `${regionLabel(region)} · ${plural(n, 'country', 'countries')}`;

// A topic tile's last line: '2 ways to play · Best 47 / 49' or '… · Not played yet'. `bestOf(mode)` → the standing best ({ found, total, … }) or null.
export function topicTileLine(topic, bestOf) {
  const ways = plural(topic.modes.length, 'way', 'ways');
  let best = null;
  for (const { mode } of topic.modes) { const b = bestOf(mode); if (b && isBetter(b, best)) best = b; }
  return `${ways} to play · ${best ? `Best ${best.found} / ${best.total}` : 'Not played yet'}`;
}

// The saved-game strip: 'Saved game: Flags · Match them · Europe — 4 of 10' (', review' or ', practice' after the region for those).
export function savedStripText({ mode, kind = 'game', region, found, missed, total }) {
  return `Saved game: ${topicOf(mode).label} · ${modeInfo(mode).short.replace(' on the map', '')} · ${regionLabel(region)}${kindTag(kind)} — ${found + missed} of ${total}`;
}
