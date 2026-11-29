// The terrain background (an experiment): a shaded-relief picture behind the country outlines, one image per projection and centre
// (tools/build-terrain.mjs reprojects Natural Earth I into each). Pure naming and URLs here; render.js draws it.

import { normaliseProjection, normaliseCentre } from './projections/index.js';

// 'equal-earth.webp' / 'equal-earth-pacific.webp'
export const terrainName = (projection, centre = null) => {
  const c = normaliseCentre(centre);
  return `${normaliseProjection(projection)}${c ? `-${c}` : ''}.webp`;
};

// Resolved against this module (like the flags), so it follows the code into a build's versioned folder.
export const terrainUrl = (projection, centre = null) => new URL(`../../terrain/${terrainName(projection, centre)}`, import.meta.url).href;
