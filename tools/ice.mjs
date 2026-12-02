// Pure raster helpers for tools/build-ice.mjs: grow and shrink a binary mask, fill it solid, trace its outline into rings, and thin the rings.
// A mask is { data: Uint8Array (0 or 1 a pixel), w, h }.

// Square-structuring-element dilation (r pixels each way), separable.
export function dilate({ data, w, h }, r) {
  const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let count = 0;
    for (let x = -r; x < w; x++) {
      if (x + r < w && data[y * w + x + r]) count++;
      if (x - r - 1 >= 0 && data[y * w + x - r - 1]) count--;
      if (x >= 0) tmp[y * w + x] = count > 0 ? 1 : 0;
    }
  }
  for (let x = 0; x < w; x++) { // along y
    let count = 0;
    for (let y = -r; y < h; y++) {
      if (y + r < h && tmp[(y + r) * w + x]) count++;
      if (y - r - 1 >= 0 && tmp[(y - r - 1) * w + x]) count--;
      if (y >= 0) out[y * w + x] = count > 0 ? 1 : 0;
    }
  }
  return { data: out, w, h };
}

// Erosion is dilation of the background. Pixels beyond the edge count as set, so a shape that runs off the edge isn't shaved there.
export function erode(mask, r) {
  const inv = { data: mask.data.map((v) => 1 - v), w: mask.w, h: mask.h };
  const grown = dilate(inv, r);
  return { data: grown.data.map((v) => 1 - v), w: mask.w, h: mask.h };
}

export const close = (mask, r) => erode(dilate(mask, r), r);

// Fills every hole: whatever can't be reached from the top row without crossing the shape is part of it. (The top row must be background.)
export function fillHoles({ data, w, h }) {
  const outside = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) if (!data[x]) { outside[x] = 1; stack.push(x); }
  while (stack.length) {
    const i = stack.pop(), x = i % w, y = (i - x) / w;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
      const j = ny * w + nx;
      if (!outside[j] && !data[j]) { outside[j] = 1; stack.push(j); }
    }
  }
  return { data: outside.map((v) => 1 - v), w, h };
}

// The outlines of the shape(s): every loop of pixel edges between set and unset pixels (beyond the edge counts as unset), as rings of
// pixel-corner coordinates [x, y] (x 0..w, y 0..h), closed (first = last). Outer outlines and the outlines of holes are all returned.
export function traceLoops({ data, w, h }) {
  const key = (x, y) => y * (w + 1) + x;
  const out = new Map(); // vertex → unused edges leaving it
  const add = (x0, y0, x1, y1) => { const k = key(x0, y0); (out.get(k) ?? out.set(k, []).get(k)).push([x1, y1]); };
  const set = (x, y) => x >= 0 && x < w && y >= 0 && y < h && data[y * w + x] === 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!data[y * w + x]) continue;
    if (!set(x, y - 1)) add(x, y, x + 1, y);          // top, left to right
    if (!set(x + 1, y)) add(x + 1, y, x + 1, y + 1);  // right, downwards
    if (!set(x, y + 1)) add(x + 1, y + 1, x, y + 1);  // bottom, right to left
    if (!set(x - 1, y)) add(x, y + 1, x, y);          // left, upwards
  }
  const loops = [];
  for (const [startKey, edges] of out) {
    while (edges.length) {
      const sx = startKey % (w + 1), sy = (startKey - sx) / (w + 1);
      const ring = [[sx, sy]];
      let [x, y] = edges.pop();
      while (!(x === sx && y === sy)) {
        ring.push([x, y]);
        const next = out.get(key(x, y));
        [x, y] = next.pop();
      }
      ring.push([sx, sy]);
      loops.push(ring);
    }
  }
  return loops;
}

// Douglas–Peucker on a closed ring (first = last), tolerance in the ring's own units. Splits at the point farthest from the start.
export function simplifyRing(ring, tol) {
  const open = ring.slice(0, -1);
  if (open.length < 4) return ring;
  const dp = (pts) => {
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
        const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
        const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
        if (d > maxD) { maxD = d; idx = i; }
      }
      if (maxD > tol) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
    }
    return pts.filter((_, i) => keep[i]);
  };
  let far = 0, fd = -1;
  for (let i = 1; i < open.length; i++) { const d = Math.hypot(open[i][0] - open[0][0], open[i][1] - open[0][1]); if (d > fd) { fd = d; far = i; } }
  const a = dp(open.slice(0, far + 1)), b = dp([...open.slice(far), open[0]]);
  const out = [...a, ...b.slice(1, -1)];
  if (out.length < 3) return ring;
  return [...out, out[0]];
}

export const ringArea = (ring) => { let s = 0; for (let i = 0; i < ring.length - 1; i++) s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]; return s / 2; };

// A shape that wraps right round the pole touches the left, right and bottom edges of the picture: its outline runs along the coast and
// then back along those edges. The map's data stores such a ring as the coast alone, from the western edge to the eastern one (the first
// and last points a world apart), and closes it along the pole when it draws it (js/map/seam.js). → that coast path as an open list of
// points, or null when the loop doesn't run from the left edge to the right edge.
export function coastPath(loop, w, h) {
  const open = loop.slice(0, -1);
  const n = open.length;
  const onEdge = ([x, y]) => x === 0 || x === w || y === h;
  let start = -1;
  for (let i = 0; i < n; i++) if (onEdge(open[i]) && !onEdge(open[(i + 1) % n])) { start = i; break; }
  if (start < 0) return null;
  const path = [open[start]];
  for (let k = 1; k <= n; k++) { const v = open[(start + k) % n]; path.push(v); if (onEdge(v)) break; }
  return path[0][0] === 0 && path.at(-1)[0] === w ? path : null;
}

// Douglas–Peucker on an open path (both ends kept).
export function simplifyOpen(path, tol) {
  if (path.length < 3) return path;
  const keep = new Uint8Array(path.length);
  keep[0] = keep[path.length - 1] = 1;
  const stack = [[0, path.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let maxD = 0, idx = -1;
    const [ax, ay] = path[a], [bx, by] = path[b];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = path[i];
      const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
      const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return path.filter((_, i) => keep[i]);
}
