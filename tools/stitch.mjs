// Natural Earth cuts every shape at ±180°, so Russia, Fiji and a few others arrive in pieces that touch along the cut.
// stitchPolygons() sews those pieces back into whole rings, unrolling longitudes past ±180 (Chukotka runs on to 190°), so the
// map can be turned to any centre and cut at the real seam instead (js/map/seam.js). Pure: no file access.
//
// A polygon is [outerRing, ...holes]; a ring is a closed list of [lon, lat] (first point = last).

export const SEAM_SNAP = 0.001; // a vertex this close to ±180° counts as on the cut
export const END_TOL = 0.01;    // two chains match when their end latitudes agree within this (degrees)

const isSeam = (x) => Math.abs(Math.abs(x) - 180) <= SEAM_SNAP;
const area = (r) => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return s / 2; };

// The runs of consecutive vertices on the cut in an open ring (no repeated last point): [{ side: ±180, start, len, lat0, lat1 }].
// start is the index of the first vertex and the run wraps round the end of the array.
function chains(open) {
  const n = open.length;
  const on = open.map((p) => isSeam(p[0]));
  if (on.every(Boolean)) return [];
  const out = [];
  for (let i = 0; i < n; i++) {
    if (!on[i] || on[(i + n - 1) % n]) continue; // not the start of a run
    let len = 1;
    while (on[(i + len) % n] && Math.sign(open[(i + len) % n][0]) === Math.sign(open[i][0])) len++;
    if (len < 2) continue;
    out.push({ side: Math.sign(open[i][0]) * 180, start: i, len, lat0: open[i][1], lat1: open[(i + len - 1) % n][1] });
  }
  return out;
}

const rotate = (arr, from, count) => Array.from({ length: count }, (_, k) => arr[(from + k) % arr.length]);

// Joins ring p (chain a) with ring q (chain b), q moved by whole worlds so the two cuts meet. Returns the merged outer ring (open).
function join(p, a, q, b, shift) {
  const pRest = rotate(p, (a.start + a.len) % p.length, p.length - a.len); // from just after the chain round to just before it
  const qRest = rotate(q, (b.start + b.len) % q.length, q.length - b.len).map(([x, y]) => [x + shift, y]);
  const c0 = p[a.start], ck = p[(a.start + a.len - 1) % p.length];
  return [...pRest, [c0[0], c0[1]], ...qRest, [ck[0], ck[1]]];
}

// Merges every pair of pieces that meet along the cut. `polygons` is one country's (or territory's) list of polygons.
// Pieces whose cut has no partner (a pole ring) are left as they are.
export function stitchPolygons(polygons) {
  let list = polygons.map((poly) => ({ outer: poly[0].slice(0, -1), holes: poly.slice(1) })); // open outer rings
  for (let guard = 0; guard < 1000; guard++) {
    let merged = false;
    outer:
    for (let i = 0; i < list.length; i++) {
      for (const a of chains(list[i].outer)) {
        for (let j = 0; j < list.length; j++) {
          if (j === i) continue;
          for (const b of chains(list[j].outer)) {
            if (b.side === a.side) continue;
            // Opposite sides of the cut, running opposite ways: p's chain ends are q's chain ends, swapped.
            if (Math.abs(a.lat0 - b.lat1) > END_TOL || Math.abs(a.lat1 - b.lat0) > END_TOL) continue;
            // The bigger piece keeps its longitudes; the smaller one is moved by a whole world to meet it (Russia stays put, Chukotka runs on to 190°).
            const iBig = Math.abs(area(list[i].outer.concat([list[i].outer[0]]))) >= Math.abs(area(list[j].outer.concat([list[j].outer[0]])));
            const [big, ca, small, cb] = iBig ? [list[i], a, list[j], b] : [list[j], b, list[i], a];
            const shift = ca.side - cb.side;
            const ring = join(big.outer, ca, small.outer, cb, shift);
            const holes = [...big.holes, ...small.holes.map((h) => h.map(([x, y]) => [x + shift, y]))];
            list = list.filter((_, k) => k !== i && k !== j);
            list.push({ outer: ring, holes });
            merged = true;
            break outer;
          }
        }
      }
    }
    if (!merged) break;
  }
  return list.map(({ outer, holes }) => [[...outer, outer[0]], ...holes]);
}

// Did stitching change anything? (for the build's log)
export const countCuts = (polygons) => polygons.reduce((n, poly) => n + chains(poly[0].slice(0, -1)).length, 0);
export { area as signedArea };
