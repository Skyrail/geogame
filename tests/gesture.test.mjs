import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pinchView, isDrag, TOUCH_SLOP, MIN_PINCH_PX } from '../js/map/gesture.js';
import * as vp from '../js/map/viewport.js';

const W = 400, H = 800;
const start = { cx: 20, cy: 10, zoom: 4 };
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('spreading the fingers zooms in by the ratio of their distances', () => {
  const r = pinchView(start, [[150, 400], [250, 400]], [[100, 400], [300, 400]], W, H); // 100 px apart → 200 px apart
  near(r.zoom, start.zoom * 2);
});

test('pinching in zooms out by the ratio', () => {
  const r = pinchView(start, [[100, 400], [300, 400]], [[150, 400], [250, 400]], W, H);
  near(r.zoom, start.zoom / 2);
});

test('the map point under the midpoint stays under it when the fingers only spread', () => {
  const prev = [[150, 300], [250, 500]], next = [[100, 250], [300, 550]]; // same midpoint (200, 400)
  const before = vp.clientToMap(start, W, H, 200, 400);
  const r = pinchView(start, prev, next, W, H);
  const after = vp.clientToMap(r, W, H, 200, 400);
  near(after[0], before[0], 1e-6);
  near(after[1], before[1], 1e-6);
});

test('moving both fingers the same way pans, with no zoom', () => {
  const prev = [[150, 400], [250, 400]], next = [[170, 380], [270, 380]]; // 20 px right, 20 px up
  const r = pinchView(start, prev, next, W, H);
  near(r.zoom, start.zoom);
  const panned = vp.panByPx(start, 20, -20, W, H);
  near(r.cx, panned.cx);
  near(r.cy, panned.cy);
});

test('the point under the old midpoint ends up under the new midpoint (zoom and pan together)', () => {
  const prev = [[150, 400], [250, 400]], next = [[120, 380], [320, 380]]; // spread and moved
  const under = vp.clientToMap(start, W, H, 200, 400);
  const r = pinchView(start, prev, next, W, H);
  const now = vp.clientToMap(r, W, H, 220, 380);
  near(now[0], under[0], 1e-3);
  near(now[1], under[1], 1e-3);
});

test('fingers that stay where they are change nothing', () => {
  const p = [[150, 400], [250, 400]];
  const r = pinchView(start, p, p, W, H);
  near(r.zoom, start.zoom);
  near(r.cx, start.cx);
  near(r.cy, start.cy);
});

test('fingers too close together (or on top of each other) give no pinch', () => {
  assert.equal(pinchView(start, [[100, 100], [100 + MIN_PINCH_PX - 1, 100]], [[90, 100], [120, 100]], W, H), null);
  assert.equal(pinchView(start, [[100, 100], [100, 100]], [[90, 100], [120, 100]], W, H), null);
  assert.equal(pinchView(start, [[100, 100], [200, 100]], [[150, 100], [150, 100]], W, H), null); // fingers meeting at a point: no scale
});

test('zoom stays inside the allowed range', () => {
  const far = pinchView({ ...start, zoom: vp.MAX_ZOOM - 1 }, [[190, 400], [210, 400]], [[0, 400], [400, 400]], W, H);
  assert.equal(far.zoom, vp.MAX_ZOOM);
  const out = pinchView({ ...start, zoom: 1.5 }, [[0, 400], [400, 400]], [[190, 400], [210, 400]], W, H);
  assert.equal(out.zoom, vp.MIN_ZOOM);
});

test('the inputs are not changed', () => {
  const s = { ...start }, prev = [[150, 400], [250, 400]], next = [[100, 400], [300, 400]];
  pinchView(s, prev, next, W, H);
  assert.deepEqual(s, start);
  assert.deepEqual(prev, [[150, 400], [250, 400]]);
});

test('isDrag: a finger is a tap until it moves past the slop', () => {
  assert.equal(isDrag([100, 100], [100, 100]), false);
  assert.equal(isDrag([100, 100], [100 + TOUCH_SLOP, 100]), false);
  assert.equal(isDrag([100, 100], [100 + TOUCH_SLOP + 1, 100]), true);
  assert.equal(isDrag([100, 100], [106, 106]), true); // diagonal: 8.49 px
  assert.ok(TOUCH_SLOP > 4); // looser than the mouse's 4 px: fingers wobble
});
