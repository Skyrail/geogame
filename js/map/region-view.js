// Camera frame for a regional game. Pure: no DOM. Boxes are [x0, y0, x1, y1] in map units (the ×100, y-down space render.js draws in).

import { countryBox } from './render.js';
import { W } from './viewport.js';

// Manual frames, as [lon0, lat0, lon1, lat1]. They win over the automatic frame for that id. A frame across the
// antimeridian uses lon1 > 180 (e.g. [150, -50, 200, 10]). Tweak or add entries when a region looks wrong.
export const REGION_FRAMES = {
  europe: [-25, 34, 50, 71],                 // Russia's largest polygon runs to the Pacific: frame Europe by hand
  'eastern-europe': [12, 41, 65, 70],        // Poland to the Urals
  americas: [-135, -56, -34, 62],            // leaves out the Arctic islands and the Aleutians
  'north-central-america': [-128, 7, -52, 62],
};

// A lon/lat box → map-unit box. Samples the edges and middle, because the projection bends the lines between corners.
export function frameToBox([lon0, lat0, lon1, lat1], projection) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const N = 8;
  // The samples are projected with their longitude wrapped, so a frame that crosses the projection's seam (the antimeridian, or a
  // centre country's opposite meridian) jumps by W. Each x is moved by whole worlds to sit next to the frame's middle.
  const refX = projection.project([(lon0 + lon1) / 2, (lat0 + lat1) / 2])[0] * 100;
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      const lon = lon0 + ((lon1 - lon0) * i) / N, lat = lat0 + ((lat1 - lat0) * j) / N;
      const [px, py] = projection.project([lon, lat]);
      const x = px * 100 + W * Math.round((refX - px * 100) / W), y = -py * 100;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  return [x0, y0, x1, y1];
}

// The smallest span of x (circular, period W) holding every [a, b] interval → [start, end]; end may exceed W / 2.
export function smallestSpan(intervals) {
  const sorted = [...intervals].sort((p, q) => p[0] - q[0]);
  const merged = [];
  for (const [a, b] of sorted) {
    const last = merged[merged.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  // Gap after merged[i] up to the next interval; the last gap wraps round to the first interval.
  let best = { gap: merged[0][0] + W - merged[merged.length - 1][1], start: merged[0][0], end: merged[merged.length - 1][1] };
  for (let i = 0; i + 1 < merged.length; i++) {
    const gap = merged[i + 1][0] - merged[i][1];
    if (gap > best.gap) best = { gap, start: merged[i + 1][0], end: merged[i][1] + W };
  }
  return [best.start, best.end];
}

// → the frame for a continent or region id, or null for World (null or an unknown id).
// `countries` are the region's countries. Automatic frame: the union of each country's largest polygon, so overseas parts
// (French Guiana, Réunion, the Canary Islands) don't stretch it, wrapping round the east–west seam.
export function regionFrame(countries, regionId, projection, frames = REGION_FRAMES) {
  if (!regionId || !countries.length) return null;
  if (Object.hasOwn(frames, regionId)) return frameToBox(frames[regionId], projection);
  const boxes = countries.map((c) => countryBox(c, projection)).filter(Boolean);
  if (!boxes.length) return null;
  const [x0, x1] = smallestSpan(boxes.map((b) => [b[0], b[2]]));
  return [x0, Math.min(...boxes.map((b) => b[1])), x1, Math.max(...boxes.map((b) => b[3]))];
}
