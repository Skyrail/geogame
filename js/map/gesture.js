// Touch gesture maths. Pure: no DOM, only viewport.js. Positions are in pixels relative to the map element.

import * as vp from './viewport.js';

export const TOUCH_SLOP = 8;    // px a finger may move and still be a tap
export const MIN_PINCH_PX = 10; // fingers closer than this give no usable pinch

const dist = ([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mid = ([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

// Has a finger moved far enough from where it went down to be a drag rather than a tap?
export const isDrag = (from, to) => Math.hypot(to[0] - from[0], to[1] - from[1]) > TOUCH_SLOP;

// Two fingers moved from `prev` to `next` ([[x, y], [x, y]] each, the same finger first). → the new view state, or null when the
// fingers were too close together to tell. The map point under the old midpoint ends up under the new one, so spreading
// zooms in about the fingers and moving both pans, in one gesture.
export function pinchView(state, prev, next, clientW, clientH) {
  const d0 = dist(prev), d1 = dist(next);
  if (!(d0 >= MIN_PINCH_PX) || !(d1 > 0)) return null;
  const [m0x, m0y] = mid(prev), [m1x, m1y] = mid(next);
  const anchor = vp.clientToMap(state, clientW, clientH, m0x, m0y);
  const zoomed = vp.zoomAt(state, d1 / d0, anchor, clientW, clientH);
  return vp.panByPx(zoomed, m1x - m0x, m1y - m0y, clientW, clientH);
}
