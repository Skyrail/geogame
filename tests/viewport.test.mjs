import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as vp from '../js/map/viewport.js';
import { near } from './helpers/util.mjs';

const CW = 1440, CH = 800;

test('world size matches the Winkel Tripel extent (aspect ≈ 1.637), the default projection', () => {
  near(vp.W / vp.H, 1.637, 0.005);
  near(vp.H, 314.16, 0.05);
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

test('fitBox: tiny box gives maxZoom, whole world gives 1, box centre becomes view centre', () => {
  assert.equal(vp.fitBox([10, 5, 10.1, 5.1], CW, CH).zoom, 10);
  assert.equal(vp.fitBox([10, 5, 10.1, 5.1], CW, CH, { maxZoom: 6 }).zoom, 6);
  assert.equal(vp.fitBox([-vp.W / 2, -vp.H / 2, vp.W / 2, vp.H / 2], CW, CH).zoom, 1);
  const v = vp.fitBox([50, 20, 150, 100], CW, CH);
  near(v.cx, 100, 1e-9);
  near(v.cy, 60, 1e-9);
  assert.ok(v.zoom > 1 && v.zoom < 10);
});

test('fitBox: the padded box fits inside the view', () => {
  const box = [50, 20, 90, 40];
  const v = vp.fitBox(box, CW, CH);
  const [w, h] = vp.viewSize(v, CW, CH);
  assert.ok(w >= (box[2] - box[0]) * 1.5 - 1e-9 && h >= (box[3] - box[1]) * 1.5 - 1e-9);
});

test('lerpView: endpoints, shortest way across the seam, log-space zoom', () => {
  const a = { cx: 10, cy: 0, zoom: 2 }, b = { cx: -30, cy: 20, zoom: 8 };
  assert.deepEqual(vp.lerpView(a, b, 0), a);
  const e = vp.lerpView(a, b, 1);
  near(e.cx, b.cx); near(e.cy, b.cy); near(e.zoom, b.zoom);
  const s = { cx: vp.W / 2 - 5, cy: 0, zoom: 1 }, t = { cx: -vp.W / 2 + 5, cy: 0, zoom: 1 };
  near(Math.abs(vp.wrapX(vp.lerpView(s, t, 1).cx - s.cx)), 10, 1e-9);
  near(Math.abs(vp.wrapX(vp.lerpView(s, t, 0.5).cx - s.cx)), 5, 1e-9);
  near(vp.lerpView({ cx: 0, cy: 0, zoom: 1 }, { cx: 0, cy: 0, zoom: 16 }, 0.5).zoom, 4, 1e-9);
});

test('worldSize follows the projection, and setWorld changes W and H', async () => {
  const ee = (await import('../js/map/projections/winkel-tripel.js')).default;
  const [w, h] = vp.worldSize(ee);
  assert.ok(Math.abs(w - 514.16) < 0.5 && Math.abs(h - 314.16) < 0.5);
  const fake = { project: ([lon, lat]) => [lon / 100, lat / 100], maxLat: 45 };
  vp.setWorld(fake);
  assert.equal(vp.W, 360);
  assert.equal(vp.H, 90);
  vp.setWorld(ee);
  assert.equal(vp.W, w);
});
