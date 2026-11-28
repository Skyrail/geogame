// Pure geo maths in lon/lat degrees. No DOM.

export const R = 6371; // Earth radius, km
export const rad = (d) => (d * Math.PI) / 180;
// An artificial cut at the antimeridian, not a real border.
export const isSplitEdge = (a, b) => Math.abs(a[0]) === 180 && Math.abs(b[0]) === 180;

export function haversineKm([lon1, lat1], [lon2, lat2]) {
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

// Even-odd ray casting over one ring of [x, y] points: does the ring cross a ray from the point an odd number of times?
export function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Even-odd over every ring (holes work automatically). The data's longitudes run past ±180 (Russia's Chukotka reaches 190°), so the
// point is tried as lon, lon + 360 and lon − 360: it is inside when any of them is.
export function pointInCountry([lon, lat], polygons) {
  for (const shift of [0, 360, -360]) {
    let inside = false;
    for (const polygon of polygons) for (const ring of polygon) if (inRing([lon + shift, lat], ring)) inside = !inside;
    if (inside) return true;
  }
  return false;
}

const toVec = ([lon, lat]) => {
  const lo = rad(lon), la = rad(lat);
  return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);

// Great-circle distance from point p to the segment a–b (km).
export function distanceToSegmentKm(p, a, b) {
  const dA = haversineKm(p, a), dB = haversineKm(p, b);
  const endpoint = Math.min(dA, dB);
  const va = toVec(a), vb = toVec(b), vp = toVec(p);
  const n = cross(va, vb);
  const nl = len(n);
  if (nl < 1e-12) return endpoint; // degenerate segment
  const nn = [n[0] / nl, n[1] / nl, n[2] / nl];
  // Is the closest point on the great circle between a and b?
  // It is when p's projection onto the plane lies inside the arc: cross(a,p)·n >= 0 and cross(p,b)·n >= 0.
  const inside = dot(cross(va, vp), nn) >= 0 && dot(cross(vp, vb), nn) >= 0;
  if (!inside) return endpoint;
  const cross_track = Math.abs(Math.asin(Math.max(-1, Math.min(1, dot(vp, nn))))) * R;
  return Math.min(cross_track, endpoint);
}


export function distanceToBorderKm(p, polygons) {
  if (pointInCountry(p, polygons)) return 0;
  let best = Infinity;
  for (const polygon of polygons) {
    for (const ring of polygon) {
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1], b = ring[i];
        if (isSplitEdge(a, b)) continue;
        const d = distanceToSegmentKm(p, a, b);
        if (d < best) best = d;
      }
    }
  }
  return best;
}
