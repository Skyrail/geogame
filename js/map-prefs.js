// How the world is drawn: the projection and the centre country. Pure, no DOM or storage.
// These are prefs only (kept with the start card's options and exported with them): they are not part of a game's settings, a
// game's save, the best key or the settings line, because they never change scoring.

import { DEFAULT_PROJECTION, normaliseProjection, PROJECTIONS } from './map/projections/index.js';

export const DEFAULT_MAP = { projection: DEFAULT_PROJECTION, centre: null }; // centre: a country id, or null for Greenwich
export const PROJECTION_IDS = Object.keys(PROJECTIONS);
export const PROJECTION_LABELS = {
  'equal-earth': 'Equal Earth (true sizes)',
  mercator: 'Mercator (true shapes)',
  'winkel-tripel': 'Winkel Tripel (balanced)',
};
export const GREENWICH = 'Greenwich';

// Anything → { projection, centre }. An unknown projection falls back to Equal Earth. A centre is any three capital letters (a country
// id); one that is not a real country is checked by the caller, who has the countries (`isCountry`, optional).
export function normaliseMapPrefs(raw, isCountry = null) {
  const r = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const centre = typeof r.centre === 'string' && /^[A-Z]{3}$/.test(r.centre) && (!isCountry || isCountry(r.centre)) ? r.centre : null;
  return { projection: normaliseProjection(r.projection), centre };
}

// 'Greenwich' or the country's name.
export const centreLabel = (centre, nameOf) => (centre ? nameOf(centre) ?? GREENWICH : GREENWICH);
