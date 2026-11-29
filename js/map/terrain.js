// The terrain background (an experiment): a shaded-relief picture behind the country outlines, one image per projection and centre
// (tools/build-terrain.mjs reprojects Natural Earth I into each). Pure naming and URLs here; render.js draws it.

import { normaliseProjection, normaliseCentre } from './projections/index.js';

// Two quality levels: 'standard' (10 800 px wide, for capable devices) and 'light' (5 400 px, a quarter of the pixels, for phones and
// low-powered devices). The map pref `terrain` is one of them, absent for the plain map.
export const TERRAIN_QUALITIES = ['standard', 'light'];
// Anything → 'standard' | 'light' | null (plain). `true` is the first version of the pref, before there were two levels.
export const normaliseTerrain = (v) => (v === 'light' ? 'light' : v === true || v === 'standard' ? 'standard' : null);

// 'equal-earth.webp' / 'equal-earth-pacific.webp', in terrain/ (standard) or terrain/light/
export const terrainName = (projection, centre = null, quality = 'standard') => {
  const c = normaliseCentre(centre);
  return `${quality === 'light' ? 'light/' : ''}${normaliseProjection(projection)}${c ? `-${c}` : ''}.webp`;
};

// Resolved against this module (like the flags), so it follows the code into a build's versioned folder.
export const terrainUrl = (projection, centre = null, quality = 'standard') => new URL(`../../terrain/${terrainName(projection, centre, quality)}`, import.meta.url).href;
