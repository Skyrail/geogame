// Pure view-state maths. No DOM, so it runs in Node tests.
// State: { cx, cy, zoom } in map units (the ×100 scaled, y-down space render.js draws in).
// The viewBox always matches the client aspect ratio (use preserveAspectRatio="none").

import equalEarth from './projections/equal-earth.js';

const SCALE = 100;
export const W = 2 * equalEarth.project([180, 0])[0] * SCALE; // world width  ≈ 544.14
export const H = 2 * equalEarth.project([0, 90])[1] * SCALE;  // world height ≈ 263.46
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
