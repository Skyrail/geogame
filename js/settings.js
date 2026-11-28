// Game settings: defaults, valid options, normalising and describing. Pure, no DOM or storage.

import { REGION_IDS, regionLabel } from './regions.js';

export const DEFAULT_SETTINGS = { mode: 'find', level: 'medium', maxTries: 3, timer: true, count: null, region: null }; // region: null = World, else a continent or region id; level only matters in Name games
export const MODE_OPTIONS = ['find', 'name'];
export const LEVEL_OPTIONS = ['easy', 'medium', 'hard'];
export const MODE_LABELS = { find: 'Find the country', name: 'Name the country' };
export const LEVEL_LABELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
export const LEVEL_DESCRIPTIONS = { easy: 'Pick from 4 nearby countries', medium: 'Pick from a list of all countries', hard: 'Type the name, no suggestions' };
export const TRIES_OPTIONS = [1, 2, 3, 4, 5];
export const COUNT_OPTIONS = [null, 50, 20, 10]; // null = all countries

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
  };
}

// 'Find the country · All 198 countries · 3 tries · timer on'; Name games show the level:
// 'Name the country (medium) · Western Africa: 10 of 16 countries · 3 tries · timer on'.
// `poolSize` is how many countries the chosen region has (totalCountries for World).
export function describeSettings(settings, poolSize, totalCountries = poolSize) {
  const { mode, level, maxTries, timer, count, region } = normaliseSettings(settings);
  const all = count === null || count >= poolSize;
  let countries;
  if (region === null) countries = all ? `All ${totalCountries} countries` : `${count} countries`;
  else countries = `${regionLabel(region)}: ${all ? `all ${poolSize}` : `${count} of ${poolSize}`} countries`;
  return [
    mode === 'name' ? `${MODE_LABELS.name} (${level})` : MODE_LABELS.find,
    countries,
    maxTries === 1 ? '1 try' : `${maxTries} tries`,
    timer ? 'timer on' : 'timer off',
  ].join(' · ');
}
