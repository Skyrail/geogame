import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as vp from '../js/map/viewport.js';

const CW = 1440, CH = 800;
const near = (a, b, tol = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} vs ${b}`);

test('world size matches the Equal Earth extent (aspect ≈ 2.054)', () => {
  near(vp.W / vp.H, 2.054, 0.005);
  near(vp.H, 263.47, 0.05);
});

test('zoom 1 shows the whole world height', () => {
  const [, , , h] = vp.viewBox(vp.initialState(), CW, CH);
  near(h, vp.H, 1e-9);
});

test('zoomAt keeps the anchor point fixed on screen', () => {
  const s = { cx: 10, cy: 5, zoom: 3 };
  const [px, py] = [400, 300];
  const anchor = vp.clientToMap(s, CW, CH, px, py);
  const s2 = vp.zoomAt(s, 1.7, anchor, CW, CH);
  const [bx, by] = vp.mapToClient(s2, CW, CH, ...anchor);
  near(bx, px, 1e-6);
  near(by, py, 1e-6);
});

test('zoom is clamped to [1, 40]', () => {
  let s = vp.initialState();
  for (let i = 0; i < 50; i++) s = vp.zoomAt(s, 2, [0, 0], CW, CH);
  assert.equal(s.zoom, 40);
  for (let i = 0; i < 50; i++) s = vp.zoomAt(s, 0.5, [0, 0], CW, CH);
  assert.equal(s.zoom, 1);
});

test('normalise wraps cx into [−W/2, W/2)', () => {
  const s = vp.normalise({ cx: vp.W / 2 + 10, cy: 0, zoom: 2 }, CW, CH);
  near(s.cx, -vp.W / 2 + 10, 1e-9);
  const t = vp.normalise({ cx: -vp.W / 2 - 10, cy: 0, zoom: 2 }, CW, CH);
  near(t.cx, vp.W / 2 - 10, 1e-9);
  near(vp.normalise({ cx: vp.W / 2, cy: 0, zoom: 1 }, CW, CH).cx, -vp.W / 2, 1e-9);
});

test('y clamp holds at zoom 1 (view centred) and zoom 40 (edges)', () => {
  assert.equal(vp.normalise({ cx: 0, cy: 100, zoom: 1 }, CW, CH).cy, 0);
  for (const zoom of [2, 40]) {
    const [, , , h] = vp.viewBox({ cx: 0, cy: 0, zoom }, CW, CH);
    near(vp.normalise({ cx: 0, cy: 1e6, zoom }, CW, CH).cy, vp.H / 2 - h / 2);
    near(vp.normalise({ cx: 0, cy: -1e6, zoom }, CW, CH).cy, -vp.H / 2 + h / 2);
  }
});

test('clientToMap and mapToClient are inverses', () => {
  const s = { cx: -30, cy: 12, zoom: 7.5 };
  for (const [px, py] of [[0, 0], [720, 400], [1439, 799], [123, 456]]) {
    const m = vp.clientToMap(s, CW, CH, px, py);
    const [bx, by] = vp.mapToClient(s, CW, CH, ...m);
    near(bx, px, 1e-8);
    near(by, py, 1e-8);
  }
});

test('panByPx moves the map with the pointer', () => {
  const s = { cx: 0, cy: 0, zoom: 4 };
  const before = vp.clientToMap(s, CW, CH, 500, 300);
  const s2 = vp.panByPx(s, 50, 20, CW, CH);
  const after = vp.clientToMap(s2, CW, CH, 550, 320);
  near(after[0], before[0], 1e-9);
  near(after[1], before[1], 1e-9);
});
