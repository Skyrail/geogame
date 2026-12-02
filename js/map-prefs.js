// How the world is drawn: the projection and the centre country. Pure, no DOM or storage.
// These are prefs only (kept with the start card's options and exported with them): they are not part of a game's settings, a
// game's save, the best key or the settings line, because they never change scoring.

import { DEFAULT_PROJECTION, normaliseProjection, normaliseCentre, CENTRES, PROJECTIONS } from './map/projections/index.js';
import { normaliseTerrain } from './map/terrain.js';

export const DEFAULT_MAP = { projection: DEFAULT_PROJECTION, centre: null }; // centre: a CENTRES id, or null for Greenwich
export const PROJECTION_IDS = Object.keys(PROJECTIONS);
export const PROJECTION_LABELS = {
  mercator: 'Mercator (true shapes)',
  'winkel-tripel': 'Winkel Tripel (balanced)',
};
export const GREENWICH = 'Greenwich';

// Anything → { projection, centre }. An unknown projection (Equal Earth, which was dropped, included) falls back to Winkel Tripel, and an unknown centre (including a country id
// saved by an earlier version) to Greenwich (null).
export function normaliseMapPrefs(raw) {
  const r = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  // `terrain` (the relief background, an experiment) is 'standard' or 'light' and present only when on, so a record without it is exactly as it was.
  const terrain = normaliseTerrain(r.terrain);
  return { projection: normaliseProjection(r.projection), centre: normaliseCentre(r.centre), ...(terrain ? { terrain } : {}) };
}

// 'Greenwich' or the centre's label.
export const centreLabel = (centre) => CENTRES[centre]?.label ?? GREENWICH;
