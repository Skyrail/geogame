// The projections a player can choose from, and `centred(projection, lon0)`, which turns the world so lon0 is in the middle.
// Every projection has the same shape: { name, project([lon, lat]) → [x, y], invert([x, y]) → [lon, lat] | null }, in unit-sphere
// units with y up. A projection may also say `maxLat` (Mercator stops short of the poles).

import mercator from './mercator.js';
import winkelTripel from './winkel-tripel.js';

export const PROJECTIONS = { 'winkel-tripel': winkelTripel, mercator }; // (Equal Earth was dropped in M23's terrain work: Winkel Tripel is the default)
export const DEFAULT_PROJECTION = 'winkel-tripel';

// → the id when it is a known projection, else the default.
export const normaliseProjection = (id) => (typeof id === 'string' && Object.hasOwn(PROJECTIONS, id) ? id : DEFAULT_PROJECTION);

// A longitude in degrees folded into [−180, 180).
export const wrapLon = (lon) => lon - 360 * Math.floor((lon + 180) / 360);

// The same interface with lon0 at x = 0: project() uses wrap(lon − lon0), invert() adds lon0 back. A lon0 of 0 returns the
// projection itself. invert() gives [NaN, NaN] where the base projection's outline ends (and null when it says null).
export function centred(projection, lon0 = 0) {
  if (!lon0) return projection;
  return {
    ...projection,
    name: projection.name,
    base: projection, // the uncentred projection, for code that cuts the rings itself (render.js)
    lon0,
    project: ([lon, lat]) => projection.project([wrapLon(lon - lon0), lat]),
    invert(xy) {
      const r = projection.invert(xy);
      if (!r || !Number.isFinite(r[0]) || !Number.isFinite(r[1]) || Math.abs(r[0]) > 180) return r ? [NaN, NaN] : null;
      return [wrapLon(r[0] + lon0), r[1]];
    },
  };
}

// The centres a player can choose. Any meridian cuts some land, but these seams cut the least: Greenwich's (180°) runs through
// Chukotka and Fiji, whose pieces are stitched and drawn whole; the Pacific one (150°E, seam at 30°W) runs through the Atlantic and
// Greenland only, which is not one of the 198 countries. null is Greenwich.
export const CENTRES = { pacific: { label: 'Pacific', lon0: 150 } };
export const CENTRE_IDS = Object.keys(CENTRES);
export const normaliseCentre = (id) => (typeof id === 'string' && Object.hasOwn(CENTRES, id) ? id : null);

// The projection for a choice: a projection id and a centre id (or null).
export const buildProjection = (id, centre = null) => centred(PROJECTIONS[normaliseProjection(id)], CENTRES[normaliseCentre(centre)]?.lon0 ?? 0);
