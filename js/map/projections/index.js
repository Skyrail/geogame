// The projections a player can choose from, and `centred(projection, lon0)`, which turns the world so lon0 is in the middle.
// Every projection has the same shape: { name, project([lon, lat]) → [x, y], invert([x, y]) → [lon, lat] | null }, in unit-sphere
// units with y up. A projection may also say `maxLat` (Mercator stops short of the poles).

import equalEarth from './equal-earth.js';
import mercator from './mercator.js';
import winkelTripel from './winkel-tripel.js';

export const PROJECTIONS = { 'equal-earth': equalEarth, mercator, 'winkel-tripel': winkelTripel };
export const DEFAULT_PROJECTION = 'equal-earth';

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

// The longitude that "centre on this country" uses: the area centroid of the country's largest polygon (flat lon/lat shoelace;
// the data has longitudes unrolled past ±180, so Russia and Fiji are whole). A country with no polygons gives 0.
export function centreLongitude(country) {
  let best = null, bestArea = -1;
  for (const polygon of country?.polygons ?? []) {
    const ring = polygon[0];
    let a = 0, cx = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      const f = xj * yi - xi * yj;
      a += f; cx += (xj + xi) * f;
    }
    if (Math.abs(a) > bestArea) { bestArea = Math.abs(a); best = { a, cx, ring }; }
  }
  if (!best) return 0;
  const lon = Math.abs(best.a) < 1e-9 ? best.ring.reduce((s, p) => s + p[0], 0) / best.ring.length : best.cx / (3 * best.a);
  return Math.round(wrapLon(lon) * 100) / 100;
}

// The projection for a choice: `centreCountry` is a country object or null.
export const buildProjection = (id, centreCountry = null) => centred(PROJECTIONS[normaliseProjection(id)], centreCountry ? centreLongitude(centreCountry) : 0);
