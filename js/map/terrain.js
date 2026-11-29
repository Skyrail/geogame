// The terrain background (an experiment): a shaded-relief picture behind the country outlines, as a tile pyramid per projection and
// centre (tools/build-terrain.mjs reprojects Natural Earth I into each). Pure naming and settings here; terrain-layer.js draws it.

import { normaliseProjection, normaliseCentre } from './projections/index.js';

// The finest level the build makes: level 5 is 16 384 px across the world (the source picture, Natural Earth I at 1:10m, is 21 600).
// Raise it, and rebuild, with a higher-resolution source. The tiles are the same files for both qualities.
export const TERRAIN_MAX_ZOOM = 5;

// Two quality levels, as caps on the same tiles: 'standard' (up to the finest level, at the screen's pixel ratio up to 2) and 'light'
// (one level coarser, at a pixel ratio of 1: far fewer pixels to draw, for phones and low-powered devices). The map pref `terrain` is
// one of them, absent for the plain map.
export const TERRAIN_QUALITIES = ['standard', 'light'];
export const TERRAIN_LEVELS = {
  standard: { maxZoom: TERRAIN_MAX_ZOOM, dpr: 2, cache: 160 },
  light: { maxZoom: TERRAIN_MAX_ZOOM - 1, dpr: 1, cache: 60 },
};
// Anything → 'standard' | 'light' | null (plain). `true` is the first version of the pref, before there were two levels.
export const normaliseTerrain = (v) => (v === 'light' ? 'light' : v === true || v === 'standard' ? 'standard' : null);

// 'winkel-tripel' / 'winkel-tripel-pacific': the folder of a projection's and centre's tiles in terrain/
export const terrainName = (projection, centre = null) => {
  const c = normaliseCentre(centre);
  return `${normaliseProjection(projection)}${c ? `-${c}` : ''}`;
};

// The tile at level z, column x, row y. Resolved against this module (like the flags), so it follows the code into a build's versioned folder.
export const terrainBase = (projection, centre = null) => new URL(`../../terrain/${terrainName(projection, centre)}/`, import.meta.url).href;
export const tilePath = (z, x, y) => `${z}/${x}/${y}.webp`;
