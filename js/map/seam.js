// Cutting rings at the map's seam. Pure: no DOM.
//
// data/countries.json rings are whole: longitudes are "unrolled", so Russia's ring runs on past 180° (Chukotka reaches 190°) instead
// of being cut at the antimeridian. A map centred on lon0 has its seam at lon0 ± 180°, so before a ring is drawn it is cut there.

import { wrapLon } from './projections/index.js';

const closeRing = (pts) => (pts.length && (pts[0][0] !== pts[pts.length - 1][0] || pts[0][1] !== pts[pts.length - 1][1]) ? [...pts, pts[0]] : pts);

// The ring as one continuous path in centred longitudes u = lon − lon0 (consecutive vertices at most 180° apart, so a ring that
// crosses the seam runs past ±180 instead of jumping). → open list of [u, lat] (the repeated last point dropped).
export function unroll(ring, lon0 = 0) {
  const open = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring;
  const out = [];
  let prev = 0;
  for (let i = 0; i < open.length; i++) {
    const [lon, lat] = open[i];
    const base = lon - lon0;
    const u = i === 0 ? base - 360 * Math.floor((base + 180) / 360) : base + 360 * Math.round((prev - base) / 360);
    out.push([u, lat]);
    prev = u;
  }
  return out;
}

const area = (pts) => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

// Sutherland–Hodgman against one vertical edge. keep(x) says which side stays; x is the edge's position.
function clip(pts, x, keepLeft) {
  const inside = (p) => (keepLeft ? p[0] <= x : p[0] >= x);
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[i];
    const ai = inside(a), bi = inside(b);
    if (ai !== bi) out.push([x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])]);
    if (bi) out.push(b);
  }
  return out;
}

// → the pieces of `ring` (closed [lon, lat] points) on a map centred on lon0, each a closed ring of [u, lat] with u in [−180, 180].
// A ring that stays inside comes back whole; one that crosses the seam comes back as one piece per side (and a ring wider than the
// world as one per copy). A ring that goes right round a pole is closed along the pole (lat ±90) so it still has an inside.
export function cutRing(ring, lon0 = 0) {
  let pts = unroll(ring, lon0);
  if (pts.length < 3) return [];
  const first = pts[0], last = pts[pts.length - 1];
  const turns = Math.round((last[0] - first[0]) / 360);
  if (turns !== 0) { // the path does not close on itself: it circles a pole
    const pole = pts.reduce((s, p) => s + p[1], 0) / pts.length < 0 ? -90 : 90;
    // Down the meridian at each end, in steps of at most 2°, so that a projection that bends the meridians (Winkel Tripel's edge of the
    // world) draws them bent, not as one straight chord that leaves a sliver of the world uncovered.
    const meridian = (u, from, to) => { const n = Math.max(1, Math.ceil(Math.abs(to - from) / 2)); return Array.from({ length: n }, (_, i) => [u, from + ((to - from) * (i + 1)) / n]); };
    pts = [...pts, ...meridian(last[0], last[1], pole), [first[0], pole], ...meridian(first[0], pole, first[1])];
  }
  let x0 = Infinity, x1 = -Infinity;
  for (const [x] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
  if (x0 >= -180 && x1 <= 180 && turns === 0) return [closeRing(pts)];
  const pieces = [];
  for (let k = Math.ceil((-180 - x1) / 360); k <= Math.floor((180 - x0) / 360); k++) {
    let part = k ? pts.map(([x, y]) => [x + 360 * k, y]) : pts;
    part = clip(clip(part, -180, false), 180, true);
    if (part.length >= 3 && Math.abs(area(part)) > 1e-12) pieces.push(closeRing(part)); // a ring that only touches the edge leaves a line, not a piece
  }
  return pieces;
}

export { wrapLon };
