// Douglas–Peucker simplification that keeps borders matching. Simplifying each country's ring on its own thins a shared border two
// different ways, so neighbours stop meeting (slivers, doubled lines). Here every ring is cut into arcs at the points where the set of
// rings using the edge changes (a junction, or where a border starts or ends); each arc is thinned once, and every ring that uses it
// gets that same result. Rings and arcs are compared by exact coordinates, which the source shares along borders.
//
// simplifyShared(groups, tol): groups is a list (one per country or territory) of polygons; a polygon is a list of closed rings
// (first point = last), a ring a list of [x, y]. Returns the same shape. A ring that would collapse below 4 points stays as it was.

// Douglas–Peucker on an open polyline (keeps endpoints).
export function dp(pts, tol) {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let maxD = 0, idx = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const key = (p) => `${p[0]},${p[1]}`;
const edgeKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function simplifyShared(groups, tol) {
  // 1. every ring, as an open list of points (the closing point dropped), with an id
  const rings = []; // { pts, keys, id }
  const refs = groups.map((polys) => polys.map((poly) => poly.map((ring) => {
    const pts = ring.slice(0, -1);
    const r = { pts, keys: pts.map(key), id: rings.length, out: null };
    rings.push(r);
    return r;
  })));

  // 2. which rings use each edge
  const owners = new Map();
  for (const r of rings) {
    const n = r.keys.length;
    for (let i = 0; i < n; i++) {
      const k = edgeKey(r.keys[i], r.keys[(i + 1) % n]);
      let s = owners.get(k);
      if (!s) owners.set(k, (s = new Set()));
      s.add(r.id);
    }
  }
  const sig = (r, i) => { const n = r.keys.length; return [...owners.get(edgeKey(r.keys[i], r.keys[(i + 1) % n]))].sort((a, b) => a - b).join(','); };

  // 3. cut each ring into arcs at nodes (vertex i joins edge i-1 and edge i), thin each distinct arc once
  const done = new Map(); // canonical arc → thinned points (in canonical direction)
  const thin = (pts) => {
    const ks = pts.map(key), fwd = ks.join(';'), back = [...ks].reverse().join(';');
    const forward = fwd <= back, canon = forward ? fwd : back;
    let s = done.get(canon);
    if (!s) done.set(canon, (s = dp(forward ? pts : [...pts].reverse(), tol)));
    return forward ? s : [...s].reverse();
  };
  for (const r of rings) {
    const n = r.pts.length;
    if (n < 3) { r.out = [...r.pts, r.pts[0]]; continue; }
    const sigs = Array.from({ length: n }, (_, i) => sig(r, i));
    const nodes = [];
    for (let i = 0; i < n; i++) if (sigs[(i - 1 + n) % n] !== sigs[i]) nodes.push(i);
    let out;
    if (nodes.length === 0) { // the whole ring is one arc, shared or not: cut it at its smallest point so every ring using it cuts it alike
      let s = 0;
      for (let i = 1; i < n; i++) if (r.keys[i] < r.keys[s]) s = i;
      const prev = r.keys[(s - 1 + n) % n], next = r.keys[(s + 1) % n];
      const dir = next <= prev ? 1 : -1; // walk from the smallest point towards its smaller neighbour: the same for both orientations
      const walk = Array.from({ length: n + 1 }, (_, j) => r.pts[((s + dir * j) % n + n) % n]);
      const t = thin(walk); // closed: first = last
      out = dir === 1 ? t : [...t].reverse(); // back in the ring's own orientation
    } else {
      out = [];
      for (let a = 0; a < nodes.length; a++) {
        const from = nodes[a], to = nodes[(a + 1) % nodes.length];
        const len = ((to - from + n) % n) || n;
        const seg = Array.from({ length: len + 1 }, (_, j) => r.pts[(from + j) % n]);
        const t = thin(seg);
        out.push(...(out.length ? t.slice(1) : t));
      }
    }
    r.out = out.length >= 4 ? out : [...r.pts, r.pts[0]]; // collapsed: keep the original
  }
  return refs.map((polys) => polys.map((poly) => poly.map((r) => r.out)));
}
