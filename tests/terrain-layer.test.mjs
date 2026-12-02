import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainLayer } from '../js/map/terrain-layer.js';
import { visibleTiles } from '../js/map/tiles.js';

// The layer with a stand-in canvas and Image: every tile "loads" a moment after it is asked for.
function rig({ cache = 20, maxZoom = 4, dense = 5, W = 514, H = 314, fail = () => false, ratio = 1 } = {}) {
  const requests = [], draws = [];
  const ctx = { clearRect() {}, drawImage(img, ...args) { draws.push({ url: img.src, args }); } };
  const canvas = { width: 0, height: 0, hidden: true, getContext: () => ctx };
  class FakeImage { set src(v) { this._src = v; requests.push(v); setTimeout(() => (fail(v) ? this.onerror?.() : this.onload?.()), 0); } get src() { return this._src; } }
  const win = { Image: FakeImage, requestAnimationFrame: (f) => setTimeout(f, 0), devicePixelRatio: ratio, fetch: async () => ({ ok: false }) };
  const layer = createTerrainLayer(canvas, { win });
  layer.set({ base: 'b/', W, H, maxZoom, dense, dpr: 1, cache });
  const settle = () => new Promise((r) => setTimeout(r, 30));
  // A 1000 × 600 px window over `vw` map units wide, centred on (cx, cy).
  const view = (cx, cy, vw) => [cx - vw / 2, cy - (vw * 0.6) / 2, vw, vw * 0.6];
  return { layer, requests, draws, canvas, settle, view, W, H };
}

test('a tile is asked for once, and drawn when it arrives', async () => {
  const t = rig();
  t.layer.draw(t.view(0, 0, 60), 1000, 600);
  await t.settle();
  const s = t.layer.stats();
  assert.equal(s.waiting, 0);
  assert.equal(s.failed, 0);
  assert.ok(s.ready >= 12); // levels 0–2 preloaded, plus the tiles on screen
  assert.equal(new Set(t.requests).size, t.requests.length); // never twice
  assert.ok(t.draws.length > 0);
});

test('a full cache still loads the tiles you pan to (a tile must not be evicted as it is made)', async () => {
  const t = rig({ cache: 20 });
  // Fill the cache at one place, then move on several times: each new place's tiles must be requested and loaded.
  const places = [[-150, -50], [-60, -40], [0, 0], [80, 60], [150, 20], [-100, 90], [40, -80]];
  for (const [cx, cy] of places) {
    const vb = t.view(cx, cy, 60);
    t.layer.draw(vb, 1000, 600);
    await t.settle();
    const z = t.layer.stats().level;
    const wanted = visibleTiles(t.W, t.H, z, vb).map(({ x, y }) => `b/${z}/${x}/${y}.webp`);
    for (const u of wanted) assert.ok(t.requests.includes(u), `${u} was never asked for after panning to ${cx},${cy} (level ${z})`);
    const s = t.layer.stats();
    assert.equal(s.waiting, 0);
    assert.ok(s.cached <= 20 + wanted.length, `${s.cached} cached`); // (the preloaded coarse levels and this frame's tiles are never evicted)
  }
});

test('the finest level is drawn from its own tiles at the final place, not from a coarse stand-in', async () => {
  const t = rig({ cache: 14 });
  for (const [cx, cy] of [[-100, 0], [100, 0], [0, 80], [-50, -80]]) {
    const vb = t.view(cx, cy, 30);
    t.layer.draw(vb, 1000, 600);
    await t.settle();
    t.draws.length = 0;
    t.layer.draw([vb[0] + 0.01, vb[1], vb[2], vb[3]], 1000, 600); // a repaint of the same view
    await t.settle();
    const z = t.layer.stats().level;
    assert.ok(z >= 3, `level ${z}`);
    assert.ok(t.draws.length > 0 && t.draws.every((d) => d.url.startsWith(`b/${z}/`)), `drew ${[...new Set(t.draws.map((d) => d.url.split('/')[1]))]} at level ${z}`);
  }
});

test('a failed tile is not drawn, is not asked for again, and does not stop the others', async () => {
  const t = rig({ fail: (u) => /\/4\/\d+\/\d+\.webp$/.test(u) });
  const vb = t.view(0, 0, 30);
  t.layer.draw(vb, 1000, 600);
  await t.settle();
  t.layer.draw([vb[0] + 0.01, vb[1], vb[2], vb[3]], 1000, 600);
  await t.settle();
  const s = t.layer.stats();
  assert.ok(s.failed > 0);
  assert.equal(new Set(t.requests).size, t.requests.length);     // never retried
  assert.ok(s.ready > 11);                                        // the other levels still loaded
  assert.ok(t.draws.every((d) => !/\/4\/\d+\/\d+\.webp$/.test(d.url)) && t.draws.length > 0); // a stand-in was drawn instead
});

test('draw() paints at once, in the caller\'s frame, and at pixel ratio 1 while the view keeps changing; sharp again once it settles', async () => {
  const t = rig({ ratio: 2 });
  t.layer.set({ base: 'b/', W: t.W, H: t.H, maxZoom: 4, dense: 5, dpr: 2, cache: 20 });
  t.canvas.width = 0;
  t.layer.draw(t.view(0, 0, 60), 1000, 600);
  assert.equal(t.canvas.width, 1000); // painted synchronously (no frame to wait for), at ratio 1 although the screen is 2×
  t.layer.draw(t.view(1, 0, 60), 1000, 600);
  assert.equal(t.canvas.width, 1000);
  await new Promise((r) => setTimeout(r, 250));
  assert.equal(t.canvas.width, 2000); // settled: redrawn at the screen's ratio
});
