// Pointer event → { id, lonLat }. Both are null when nothing is there.

import * as vp from './viewport.js';
import { countryIdAt } from './render.js';

const SCALE = 100;

// Client pixel → [lon, lat], or null outside the projection's outline (and NaN-safe).
export function clientToLonLat(viewState, clientW, clientH, px, py, projection) {
  const [mx, my] = vp.clientToMap(viewState, clientW, clientH, px, py);
  const x = vp.wrapX(mx) / SCALE; // fold the left/right copies onto the middle one
  const y = -my / SCALE;          // SVG y points down
  const inv = projection.invert([x, y]);
  if (!inv) return null; // a projection says null outside its outline
  const [lon, lat] = inv;
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90) return null;
  return [lon, lat];
}

export function hitTest(event, svg, viewState, projection) {
  const r = svg.getBoundingClientRect();
  const id = countryIdAt(event.target);
  const lonLat = clientToLonLat(viewState, r.width, r.height, event.clientX - r.left, event.clientY - r.top, projection);
  return { id, lonLat };
}
