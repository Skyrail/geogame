// How far apart are two countries, and which are nearest? Pure, no DOM. Lon/lat degrees, km.

import { distanceToSegmentKm, haversineKm, pointInCountry, isSplitEdge, rad, R } from './distance.js';

const KM_PER_DEG = (Math.PI * R) / 180;

// Simplified borders don't quite meet: anything under this counts as touching (5 km on the 1:50m map; 2 km since 1:10m, whose borders meet closely, so the 4 km Bering Strait gap is not a border).
export const TOUCH_KM = 2;
// How many bounding-box-nearest countries get an exact distance in nearestCountries.
export const EXACT_CANDIDATES = 15;

// Bounding box of every polygon (outer ring) of a country, cached.
const boxCache = new WeakMap();
function polygonBoxes(country) {
  let boxes = boxCache.get(country);
  if (!boxes) {
    boxes = country.polygons.map((polygon) => {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const [x, y] of polygon[0]) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      return { x0, x1, y0, y1, polygon };
    });
    boxCache.set(country, boxes);
  }
  return boxes;
}

// Every vertex of a country in flat arrays, plus a sparse sample of unit vectors for the coarse pass.
const MAX_SAMPLES = 250;
const flatCache = new WeakMap();
function flatten(country) {
  let f = flatCache.get(country);
  if (f) return f;
  const xs = [], ys = [], ring = [];
  let r = 0;
  for (const polygon of country.polygons) {
    for (const pts of polygon) {
      for (const [x, y] of pts) { xs.push(x); ys.push(y); ring.push(r); }
      r++;
    }
  }
  const n = xs.length;
  const step = Math.max(1, Math.ceil(n / MAX_SAMPLES));
  const idx = [], vec = [];
  for (let i = 0; i < n; i += step) {
    const lo = rad(xs[i]), la = rad(ys[i]);
    idx.push(i);
    vec.push(Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la));
  }
  f = { xs, ys, ring, n, step, idx, vec };
  flatCache.set(country, f);
  return f;
}

const CANDIDATES = 4; // how many close regions get the exact refinement

// Exact distance between the vertices and segments of two windows (index ranges) of the flat arrays.
function refine(A, ia, B, jb, win) {
  const [a0, a1] = [Math.max(0, ia - win.a), Math.min(A.n - 1, ia + win.a)];
  const [b0, b1] = [Math.max(0, jb - win.b), Math.min(B.n - 1, jb + win.b)];
  let best = Infinity;
  const sweep = (P, p0, p1, Q, q0, q1) => {
    for (let i = p0; i <= p1; i++) {
      const pt = [P.xs[i], P.ys[i]];
      for (let j = q0 + 1; j <= q1; j++) {
        if (Q.ring[j] !== Q.ring[j - 1]) continue;
        const u = [Q.xs[j - 1], Q.ys[j - 1]], v = [Q.xs[j], Q.ys[j]];
        if (isSplitEdge(u, v)) continue;
        const d = distanceToSegmentKm(pt, u, v);
        if (d < best) best = d;
      }
      if (q1 === q0) best = Math.min(best, haversineKm(pt, [Q.xs[q0], Q.ys[q0]]));
    }
  };
  sweep(A, a0, a1, B, b0, b1);
  sweep(B, b0, b1, A, a0, a1);
  return best;
}

// Border to border, in km: 0 if the countries touch or overlap (or are within TOUCH_KM).
// Coarse pass over sampled vertices finds the closest regions, then an exact pass looks only around those.
export function countryDistanceKm(a, b) {
  if (a === b || a.id === b.id) return 0;
  const A = flatten(a), B = flatten(b);

  // Nearest B sample for every A sample (largest dot product of unit vectors = smallest angle).
  const near = [];
  for (let i = 0; i < A.idx.length; i++) {
    const ax = A.vec[3 * i], ay = A.vec[3 * i + 1], az = A.vec[3 * i + 2];
    let bestDot = -2, bestJ = 0;
    for (let j = 0; j < B.idx.length; j++) {
      const dot = ax * B.vec[3 * j] + ay * B.vec[3 * j + 1] + az * B.vec[3 * j + 2];
      if (dot > bestDot) { bestDot = dot; bestJ = j; }
    }
    near.push({ i: A.idx[i], j: B.idx[bestJ], dot: bestDot });
  }
  near.sort((p, q) => q.dot - p.dot);
  const chosen = [];
  for (const c of near) {
    if (chosen.length >= CANDIDATES) break;
    if (chosen.some((o) => Math.abs(o.i - c.i) < 3 * A.step && Math.abs(o.j - c.j) < 3 * B.step)) continue;
    chosen.push(c);
  }

  // One check for containment (Lesotho inside South Africa): a vertex of one lying inside the other.
  const first = chosen[0];
  if (pointInCountry([A.xs[first.i], A.ys[first.i]], b.polygons) || pointInCountry([B.xs[first.j], B.ys[first.j]], a.polygons)) return 0;

  const win = { a: Math.max(2, A.step), b: Math.max(2, B.step) };
  let best = Infinity;
  for (const { i, j } of chosen) {
    const d = refine(A, i, B, j, win);
    if (d < best) best = d;
    if (best < TOUCH_KM) return 0;
  }
  return best;
}

// Smallest gap between any two polygon boxes, in km (a cheap, rough stand-in for the real distance).
function boxGapKm(a, b) {
  let best = Infinity;
  for (const p of polygonBoxes(a)) {
    for (const q of polygonBoxes(b)) {
      const dLat = Math.max(0, p.y0 - q.y1, q.y0 - p.y1);
      // The data's longitudes run past ±180, so q is tried a world to the left and right as well.
      const wrapped = Math.min(...[-360, 0, 360].map((s) => Math.max(0, p.x0 - (q.x1 + s), q.x0 + s - p.x1)));
      const midLat = Math.min(89.9, Math.max(Math.abs(p.y0), Math.abs(p.y1), Math.abs(q.y0), Math.abs(q.y1)));
      const g = Math.hypot(dLat, wrapped * Math.cos(rad(midLat))) * KM_PER_DEG;
      if (g < best) best = g;
    }
  }
  return best;
}

// The n countries in `pool` closest to `target` (not counting target itself), nearest first; ties go to the lower id.
export function nearestCountries(target, pool, n) {
  const others = pool.filter((c) => c.id !== target.id);
  const byGap = others
    .map((c) => ({ c, gap: boxGapKm(target, c) }))
    .sort((x, y) => x.gap - y.gap || (x.c.id < y.c.id ? -1 : 1))
    .slice(0, Math.max(n, EXACT_CANDIDATES));
  return byGap
    .map(({ c }) => ({ c, km: countryDistanceKm(target, c) }))
    .sort((x, y) => x.km - y.km || (x.c.id < y.c.id ? -1 : 1))
    .slice(0, n)
    .map(({ c }) => c);
}
