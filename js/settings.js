// Game settings: defaults, valid options, normalising and describing. Pure, no DOM or storage.

export const DEFAULT_SETTINGS = { maxTries: 3, timer: true, count: null };
export const TRIES_OPTIONS = [1, 2, 3, 4, 5];
export const COUNT_OPTIONS = [null, 50, 20, 10]; // null = all countries

// Anything → a complete, valid settings object. Invalid or missing keys fall back to their default; unknown keys are dropped.
export function normaliseSettings(raw) {
  const r = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const d = DEFAULT_SETTINGS;
  return {
    maxTries: TRIES_OPTIONS.includes(r.maxTries) ? r.maxTries : d.maxTries,
    timer: typeof r.timer === 'boolean' ? r.timer : d.timer,
    count: COUNT_OPTIONS.includes(r.count) ? r.count : d.count,
  };
}

// 'All 198 countries · 3 tries · timer on'
export function describeSettings(settings, totalCountries) {
  const { maxTries, timer, count } = normaliseSettings(settings);
  return [
    count === null ? `All ${totalCountries} countries` : `${count} countries`,
    maxTries === 1 ? '1 try' : `${maxTries} tries`,
    timer ? 'timer on' : 'timer off',
  ].join(' · ');
}
