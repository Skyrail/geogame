// Dissolves the borders between polygons that were merged into one country (Somaliland into Somalia, Northern Cyprus and the bases into
// Cyprus, Baikonur into Kazakhstan, …): where two pieces share an edge the edge is cancelled, so they become one outline and no line is
// drawn between them. Pure: no file access. Pieces that share no edge are left exactly as they are.
//
// A polygon is [outerRing, ...holes]; a ring is a closed list of [lon, lat] (first point = last). Shared edges must meet vertex for vertex
// (Natural Earth's neighbouring features do); if the result doesn't add up (a different total area, or a ring that doesn't close) the
// group is returned unchanged rather than guessed at.

const key = (p) => `${p[0]},${p[1]}`;
const area = (open) => { let s = 0; for (let i = 0; i < open.length; i++) { const [x0, y0] = open[i], [x1, y1] = open[(i + 1) % open.length]; s += x0 * y1 - x1 * y0; } return s / 2; };

// An open ring, turned so outer rings run counter-clockwise and holes clockwise (so a shared edge is walked in opposite ways).
function oriented(ring, outer) {
  const open = ring.slice(0, -1);
  return (area(open) > 0) === outer ? open : [...open].reverse();
}
const edgesOf = (open) => open.map((p, i) => [p, open[(i + 1) % open.length]]);
const polyArea = (poly) => poly.reduce((s, ring, i) => s + (i === 0 ? 1 : -1) * Math.abs(area(ring.slice(0, -1))), 0);

function dissolveGroup(polys) {
  const rings = polys.flatMap((poly) => poly.map((ring, i) => oriented(ring, i === 0)));
  const pool = new Map(); // "u>v" → [edge, …]
  for (const ring of rings) for (const [u, v] of edgesOf(ring)) { const k = `${key(u)}>${key(v)}`; (pool.get(k) ?? pool.set(k, []).get(k)).push([u, v]); }
  const left = [];
  for (const [k, list] of pool) {
    const [u, v] = list[0];
    const back = pool.get(`${key(v)}>${key(u)}`)?.length ?? 0;
    const keep = list.length - back;
    for (let i = 0; i < keep; i++) left.push([u, v]); // opposite edges cancel in pairs
  }
  const out = new Map(); // start vertex → unused edges leaving it
  for (const e of left) (out.get(key(e[0])) ?? out.set(key(e[0]), []).get(key(e[0]))).push(e);
  const chains = [];
  for (const e of left) {
    if (e.used) continue;
    const ring = [];
    let cur = e;
    for (let guard = 0; guard <= left.length; guard++) {
      cur.used = true;
      ring.push(cur[0]);
      const next = (out.get(key(cur[1])) ?? []).find((x) => !x.used);
      if (!next) { if (key(cur[1]) !== key(ring[0])) return null; break; } // the ring didn't close
      cur = next;
      if (key(cur[0]) === key(ring[0]) && cur.used) break;
    }
    chains.push(ring);
  }
  const outers = chains.filter((r) => area(r) > 0).map((r) => ({ ring: r, a: area(r), holes: [] }));
  const bbox = (r) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))];
  for (const h of chains.filter((r) => area(r) < 0)) {
    const hb = bbox(h);
    const host = outers.filter((o) => { const b = bbox(o.ring); return b[0] <= hb[0] && b[1] <= hb[1] && b[2] >= hb[2] && b[3] >= hb[3]; }).sort((a, b) => a.a - b.a)[0];
    if (!host) return null;
    host.holes.push(h);
  }
  const result = outers.map((o) => [[...o.ring, o.ring[0]], ...o.holes.map((h) => [...h, h[0]])]);
  const before = polys.reduce((s, p) => s + polyArea(p), 0), after = result.reduce((s, p) => s + polyArea(p), 0);
  return Math.abs(before - after) <= 1e-9 * Math.max(1, Math.abs(before)) ? result : null;
}

// → { polygons, joined }: the polygons with shared edges dissolved, and how many groups of pieces were joined.
export function dissolvePolygons(polygons) {
  const edges = polygons.map((poly) => new Set(poly.flatMap((ring, i) => edgesOf(oriented(ring, i === 0)).map(([u, v]) => `${key(u)}>${key(v)}`))));
  const parent = polygons.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < polygons.length; i++) {
    for (let j = i + 1; j < polygons.length; j++) {
      for (const k of edges[i]) {
        const [u, v] = k.split('>');
        if (edges[j].has(`${v}>${u}`)) { parent[find(j)] = find(i); break; }
      }
    }
  }
  const groups = new Map();
  polygons.forEach((p, i) => (groups.get(find(i)) ?? groups.set(find(i), []).get(find(i))).push(p));
  const out = [];
  let joined = 0;
  for (const group of groups.values()) {
    const merged = group.length > 1 ? dissolveGroup(group) : null;
    if (merged) { out.push(...merged); joined++; } else out.push(...group);
  }
  return { polygons: out, joined };
}
