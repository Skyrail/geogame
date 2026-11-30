// The terrain background (an experiment): a shaded-relief picture behind the country outlines, as a tile pyramid per projection and
// centre (tools/build-terrain.mjs reprojects Natural Earth I into each). Pure naming and settings here; terrain-layer.js draws it.

import { normaliseProjection, normaliseCentre } from './projections/index.js';

// Levels 0..TERRAIN_DENSE_ZOOM are built for every tile (level 5 is 16 384 px across the world). Finer levels are built only where there is
// something to see, and only for some projections (see TERRAIN_MAX_ZOOM): the set's meta.json says which tiles exist. The source is
// NASA's Blue Marble Next Generation (86 400 px across the world), so level 6 (32 768 px) is at its real resolution; level 7 would be.
export const TERRAIN_DENSE_ZOOM = 5;
export const TERRAIN_MAX_ZOOM = { 'winkel-tripel': 6, mercator: 5 };
export const terrainMaxZoom = (projection) => TERRAIN_MAX_ZOOM[normaliseProjection(projection)] ?? TERRAIN_DENSE_ZOOM;

// Two quality levels, as caps on the same tiles: 'standard' (up to the finest level, at the screen's pixel ratio up to 2) and 'light'
// (one level coarser, at a pixel ratio of 1: far fewer pixels to draw, for phones and low-powered devices). The map pref `terrain` is
// one of them, absent for the plain map.
export const TERRAIN_QUALITIES = ['standard', 'light'];
export const TERRAIN_LEVELS = {
  standard: { below: 0, dpr: 2, cache: 160 },
  light: { below: 1, dpr: 1, cache: 60 },
};
// The layer's settings for a quality and projection: how fine it may go, the complete levels, the pixel ratio and the tile cache.
export const terrainSettings = (quality, projection) => {
  const { below, dpr, cache } = TERRAIN_LEVELS[quality];
  return { maxZoom: Math.max(0, terrainMaxZoom(projection) - below), dense: TERRAIN_DENSE_ZOOM, dpr, cache };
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
