// Pure view-state maths. No DOM, so it runs in Node tests.
// State: { cx, cy, zoom } in map units (the ×100 scaled, y-down space render.js draws in).
// The viewBox always matches the client aspect ratio (use preserveAspectRatio="none").

import equalEarth from './projections/equal-earth.js';

const SCALE = 100;

// The world's size in map units comes from the active projection: its extent at lon ±180 and lat ±90 (see worldSize).
// W and H are live bindings; setWorld() changes them. They start as Equal Earth's (W ≈ 541.33, H ≈ 263.47).
export function worldSize(projection) {
  const base = projection.base ?? projection; // a centred projection has the same size as the one it turns
  const top = base.maxLat ?? 90; // Mercator stops short of the poles
  return [2 * base.project([180, 0])[0] * SCALE, 2 * base.project([0, top])[1] * SCALE];
}
export let W, H;
export function setWorld(projection) { [W, H] = worldSize(projection); }
setWorld(equalEarth);
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 40;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const initialState = () => ({ cx: 0, cy: 0, zoom: 1 });

// Size of the visible area in map units.
export function viewSize(state, clientW, clientH) {
  const h = H / state.zoom;
  return [h * (clientW / clientH), h];
}

export function viewBox(state, clientW, clientH) {
  const [w, h] = viewSize(state, clientW, clientH);
  return [state.cx - w / 2, state.cy - h / 2, w, h];
}

export function unitsPerPx(state, clientW, clientH) {
  return H / state.zoom / clientH;
}

export function wrapX(x) {
  return x - W * Math.floor((x + W / 2) / W); // into [−W/2, W/2)
}

export function normalise(state, clientW, clientH) {
  const [, h] = viewSize(state, clientW, clientH);
  const cy = h >= H ? 0 : clamp(state.cy, -H / 2 + h / 2, H / 2 - h / 2);
  return { cx: wrapX(state.cx), cy, zoom: state.zoom };
}

// Zoom by `factor`, keeping map point `pointMap` where it is on screen.
export function zoomAt(state, factor, pointMap, clientW, clientH) {
  const zoom = clamp(state.zoom * factor, MIN_ZOOM, MAX_ZOOM);
  const k = state.zoom / zoom;
  const next = {
    cx: pointMap[0] - (pointMap[0] - state.cx) * k,
    cy: pointMap[1] - (pointMap[1] - state.cy) * k,
    zoom,
  };
  return normalise(next, clientW, clientH);
}

export function zoomAtCentre(state, factor, clientW, clientH) {
  return zoomAt(state, factor, [state.cx, state.cy], clientW, clientH);
}

export function panBy(state, dxMap, dyMap, clientW, clientH) {
  return normalise({ ...state, cx: state.cx + dxMap, cy: state.cy + dyMap }, clientW, clientH);
}

// Pan by a screen-pixel delta (a drag moves the map with the pointer, so the view moves the other way).
export function panByPx(state, dxPx, dyPx, clientW, clientH) {
  const u = unitsPerPx(state, clientW, clientH);
  return panBy(state, -dxPx * u, -dyPx * u, clientW, clientH);
}

// Pan by a fraction of the visible area (keyboard arrows).
export function panByFraction(state, fx, fy, clientW, clientH) {
  const [w, h] = viewSize(state, clientW, clientH);
  return panBy(state, fx * w, fy * h, clientW, clientH);
}

export function reset(clientW, clientH) {
  return normalise(initialState(), clientW, clientH);
}

export function clientToMap(state, clientW, clientH, px, py) {
  const [x, y, w, h] = viewBox(state, clientW, clientH);
  return [x + (px / clientW) * w, y + (py / clientH) * h];
}

export function mapToClient(state, clientW, clientH, mx, my) {
  const [x, y, w, h] = viewBox(state, clientW, clientH);
  return [((mx - x) / w) * clientW, ((my - y) / h) * clientH];
}

// View that centres on box [x0, y0, x1, y1] (map units) with `pad` (fraction of the box size) on each side.
// Zoom is clamped to [1, maxZoom], so a tiny box gives maxZoom and the whole world gives 1.
export function fitBox([x0, y0, x1, y1], clientW, clientH, { pad = 0.25, maxZoom = 10 } = {}) {
  const f = 1 + 2 * pad;
  const bw = (x1 - x0) * f, bh = (y1 - y0) * f;
  const fitH = bh > 0 ? H / bh : Infinity;                                  // box height fits the view height
  const fitW = bw > 0 ? (H * clientW) / (clientH * bw) : Infinity;          // box width fits the view width
  const zoom = clamp(Math.min(fitH, fitW), MIN_ZOOM, Math.min(maxZoom, MAX_ZOOM));
  return normalise({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, zoom }, clientW, clientH);
}

// Like fitBox, but the box is framed in the part of the view a panel leaves free: `right` / `left` px covered at a side (a docked side
// panel, the map buttons), `top` px at the top (the pause chip) and `bottom` px at the bottom (a dock or sheet). With bottom 0 it is the same as fitBox on the narrower width, shifted so
// the box sits in the free part.
export function fitClear([x0, y0, x1, y1], clientW, clientH, { right = 0, bottom = 0, left = 0, top = 0 } = {}, { pad = 0.25, maxZoom = 10 } = {}) {
  const r = clamp(right, 0, clientW - 1), b = clamp(bottom, 0, clientH - 1), l = clamp(left, 0, clientW - 1 - r), t = clamp(top, 0, clientH - 1 - b);
  const f = 1 + 2 * pad;
  const bw = (x1 - x0) * f, bh = (y1 - y0) * f;
  // The visible height is H / zoom map units and the free part is a fraction of it; the box must fit that part.
  const fitH = bh > 0 ? (H * (clientH - b - t)) / (clientH * bh) : Infinity;
  const fitW = bw > 0 ? (H * (clientW - r - l)) / (clientH * bw) : Infinity;
  const zoom = clamp(Math.min(fitH, fitW), MIN_ZOOM, Math.min(maxZoom, MAX_ZOOM));
  const u = H / zoom / clientH; // map units per px
  // The free part's centre is right/2 px left of and bottom/2 px above the view's: put the box there.
  return normalise({ cx: (x0 + x1) / 2 + ((r - l) / 2) * u, cy: (y0 + y1) / 2 + ((b - t) / 2) * u, zoom }, clientW, clientH);
}

// Interpolate between two views: cx the short way round the world, zoom in log space.
export function lerpView(a, b, t) {
  const dx = wrapX(b.cx - a.cx);
  return {
    cx: wrapX(a.cx + dx * t),
    cy: a.cy + (b.cy - a.cy) * t,
    zoom: a.zoom * Math.pow(b.zoom / a.zoom, t),
  };
}
