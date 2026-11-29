// Game settings: defaults, valid options, normalising and describing. Pure, no DOM or storage.

import { REGION_IDS, regionLabel } from './regions.js';
import { plural } from './util.js';

// region: null = World, else a continent or region id. level only matters in LEVEL_MODES.
// flagHint: Find the country only: the target's flag beside its name from the start (off by default; it has its own bests).
// anyOrder: Name the country only: the player picks which country to name next, instead of the game (off by default; it has its own bests).
// countdown: seconds allowed for each country (0 = no limit); when it runs out the country is revealed as missed.
// showFlags: a flag beside the answer in Find, Name and the capital games (the flag modes always show flags).
// showNames: country-name labels on the map in the LABEL_MODES (the flag and capital modes); Find and Name never have them.
export const DEFAULT_SETTINGS = { mode: 'find', level: 'medium', maxTries: 3, timer: true, count: null, region: null, showFlags: true, showNames: true, countdown: 0, flagHint: false, anyOrder: false };
export const MODE_OPTIONS = ['find', 'name', 'flag-name', 'flag-pick', 'capital-name', 'capital-find', 'flag-match'];
export const LEVEL_MODES = ['name', 'flag-pick', 'capital-name']; // the modes that have a difficulty level (Name the flag and Find the capital are played by clicking the map)
export const FLAG_MODES = ['flag-name', 'flag-pick', 'flag-match'];
// Name the country with "You pick" (M21): the option only means anything there, so it is ignored in the other modes.
export const isAnyOrder = ({ mode, anyOrder }) => mode === 'name' && !!anyOrder;
// Match the flags and any-order games have no countdown: the option is hidden and ignored for them. Takes the settings.
export const hasCountdown = (s) => s.mode !== 'flag-match' && !isAnyOrder(s);
export const CAPITAL_MODES = ['capital-name', 'capital-find'];
// The modes that can draw country-name labels on the map (the showNames option): the flag modes and the capital modes.
export const LABEL_MODES = [...FLAG_MODES, ...CAPITAL_MODES];
export const LEVEL_OPTIONS = ['easy', 'medium', 'hard'];
export const MODE_LABELS = {
  find: 'Find the country', name: 'Name the country', 'flag-name': 'Name the flag', 'flag-pick': 'Pick the flag', 'flag-match': 'Match the flags',
  'capital-name': 'Name the capital', 'capital-find': 'Find the capital',
};
// Name the country's Order row: who picks the next country, and the line shown under it.
export const ORDER_LABELS = { game: 'Game picks', you: 'You pick' };
export const ORDER_NOTE = 'Click any country, then name it';
export const LEVEL_LABELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const NAME_LEVELS = { easy: 'Pick from 4 nearby countries', medium: 'Pick from a list of all countries', hard: 'Type the name, no suggestions' };
export const LEVEL_DESCRIPTIONS = {
  name: NAME_LEVELS,
  'flag-pick': { easy: 'Pick from 4 nearby flags', medium: 'Pick from 4 look-alike flags', hard: 'Pick from 8 flags, including look-alikes' },
  'capital-name': { easy: 'Pick from 4 nearby capitals', medium: 'Pick from a list of all capitals', hard: 'Type the capital, no suggestions' },
};
export const TRIES_OPTIONS = [1, 2, 3, 4, 5];
export const COUNT_OPTIONS = [null, 50, 20, 10]; // null = all countries
export const COUNTDOWN_OPTIONS = [0, 10, 20, 30, 60]; // seconds per country; 0 = Off

// '1 try' / '3 tries'.
export const triesText = (n) => plural(n, 'try', 'tries');

// What a saved game or history entry is, as a suffix: ', review', ', practice', or '' for a normal game.
export const kindTag = (kind) => (kind === 'review' ? ', review' : kind === 'practice' ? ', practice' : '');

// Anything → a complete, valid settings object. Invalid or missing keys fall back to their default; unknown keys are dropped.
export function normaliseSettings(raw) {
  const r = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const d = DEFAULT_SETTINGS;
  return {
    mode: MODE_OPTIONS.includes(r.mode) ? r.mode : d.mode, // a save or prefs from before modes existed is a Find game
    level: LEVEL_OPTIONS.includes(r.level) ? r.level : d.level,
    maxTries: TRIES_OPTIONS.includes(r.maxTries) ? r.maxTries : d.maxTries,
    timer: typeof r.timer === 'boolean' ? r.timer : d.timer,
    count: COUNT_OPTIONS.includes(r.count) ? r.count : d.count,
    region: REGION_IDS.includes(r.region) ? r.region : d.region, // an id that no longer exists falls back to World
    showFlags: typeof r.showFlags === 'boolean' ? r.showFlags : d.showFlags, // a save from before flags has them on
    showNames: typeof r.showNames === 'boolean' ? r.showNames : d.showNames, // a save from before this option has the labels on
    countdown: COUNTDOWN_OPTIONS.includes(r.countdown) ? r.countdown : d.countdown, // a save from before this option has no time limit
    flagHint: typeof r.flagHint === 'boolean' ? r.flagHint : d.flagHint, // a save from before this option has no hint
    anyOrder: typeof r.anyOrder === 'boolean' ? r.anyOrder : d.anyOrder, // a save from before this option has the game pick
  };
}

// 'Find the country · All 198 countries · 3 tries · timer on'; modes with a level show it:
// 'Name the country (medium) · Western Africa: 10 of 16 countries · 3 tries · timer on'.
// A countdown adds '· 20 s per country', the Find flag hint '· flag hint' and Name the country's own order '· any order' at the end. showFlags and showNames aren't part of the line.
// `poolSize` is how many countries the chosen region has (totalCountries for World).
// A practice game (`kind: 'practice'`) is 'Practice · …' and, like a review round (`kind: 'review'`), counts its own `total`.
// A review gets a prefix, 'Review · ' or 'Review 2 · ' for the second, and counts its own `total`
// (the set, ignoring the count option): 'Review · Find the country · Europe: 7 countries · 3 tries · timer on'.
export function describeSettings(settings, poolSize, totalCountries = poolSize, { kind = 'game', round = 1, total = 0 } = {}) {
  const norm = normaliseSettings(settings);
  const { mode, level, maxTries, timer, count, region, countdown, flagHint } = norm;
  const review = kind === 'review', fixed = review || kind === 'practice';
  const all = count === null || count >= poolSize;
  const n = (k) => plural(k, 'country', 'countries');
  let countries;
  if (fixed) countries = region === null ? n(total) : `${regionLabel(region)}: ${n(total)}`;
  else if (region === null) countries = all ? `All ${totalCountries} countries` : `${count} countries`;
  else countries = `${regionLabel(region)}: ${all ? `all ${poolSize}` : `${count} of ${poolSize}`} countries`;
  return [
    ...(review ? [round > 1 ? `Review ${round}` : 'Review'] : kind === 'practice' ? ['Practice'] : []),
    LEVEL_MODES.includes(mode) ? `${MODE_LABELS[mode]} (${level})` : MODE_LABELS[mode],
    countries,
    triesText(maxTries),
    timer ? 'timer on' : 'timer off',
    ...(countdown > 0 && hasCountdown(norm) ? [`${countdown} s per country`] : []), // only when on: the line is unchanged without it
    ...(flagHint && mode === 'find' ? ['flag hint'] : []),
    ...(isAnyOrder(norm) ? ['any order'] : []),
  ].join(' · ');
}

// --- M20: topics. The start flow picks a topic first, then one of its ways to play. Every mode is in exactly one topic.
// `short` is the label in the setup dock ("Find it on the map"), `blurb` its one line; MODE_LABELS keeps the full names for the settings line, stats and the in-game label.
export const TOPICS = [
  {
    id: 'countries', label: 'Countries', blurb: 'Find them on the map, or name them',
    modes: [
      { mode: 'find', short: 'Find it on the map', blurb: "Click the country you're asked for" },
      { mode: 'name', short: 'Name it', blurb: 'Name the highlighted country' },
    ],
  },
  {
    id: 'flags', label: 'Flags', blurb: 'Match every flag to its country',
    modes: [
      { mode: 'flag-name', short: 'Find it on the map', blurb: 'Click the country with this flag' },
      { mode: 'flag-pick', short: 'Pick it', blurb: 'Pick the flag of the country' },
      { mode: 'flag-match', short: 'Match them', blurb: 'Drag each flag onto its country' },
    ],
  },
  {
    id: 'capitals', label: 'Capitals', blurb: 'Know your capital cities',
    modes: [
      { mode: 'capital-find', short: 'Find it on the map', blurb: 'Click the country for a capital' },
      { mode: 'capital-name', short: 'Name it', blurb: 'Name the capital of a country' },
    ],
  },
];
export const TOPIC_IDS = TOPICS.map((t) => t.id);
export const topicById = (id) => TOPICS.find((t) => t.id === id) ?? TOPICS[0];
// The topic a mode belongs to (an unknown mode is a Find game, so Countries).
export const topicOf = (mode) => TOPICS.find((t) => t.modes.some((m) => m.mode === mode)) ?? TOPICS[0];
export const topicModes = (topicId) => topicById(topicId).modes.map((m) => m.mode);
// A mode's short label and blurb inside its topic.
export const modeInfo = (mode) => topicOf(mode).modes.find((m) => m.mode === mode) ?? TOPICS[0].modes[0];
