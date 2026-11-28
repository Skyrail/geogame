import { test } from 'node:test';
import assert from 'node:assert/strict';
import wt, { solve } from '../js/map/projections/winkel-tripel.js';
import { near } from './helpers/util.mjs';

test('round trip within 1e-6° on a 5° grid, including the edges and ±89°', () => {
  const lats = [];
  for (let lat = -90; lat <= 90; lat += 5) lats.push(lat);
  lats.push(-89, 89, -89.9, 89.9);
  for (let lon = -180; lon <= 180; lon += 5) {
    for (const lat of lats) {
      const r = wt.invert(wt.project([lon, lat]));
      assert.ok(r, `null at [${lon}, ${lat}]`);
      // At a pole every longitude is the same point (the pole is a line): compare where it lands, not the longitude.
      if (Math.abs(lat) < 90) near(r[0], lon, 1e-6, `lon at [${lon}, ${lat}]`);
      near(r[1], lat, 1e-6, `lat at [${lon}, ${lat}]`);
      const back = wt.project(r);
      near(back[0], wt.project([lon, lat])[0], 1e-9);
      near(back[1], wt.project([lon, lat])[1], 1e-9);
    }
  }
});

test('known values', () => {
  const [ox, oy] = wt.project([0, 0]);
  near(ox, 0, 1e-12); near(oy, 0, 1e-12);
  near(wt.project([180, 0])[0], (2 + Math.PI) / 2, 1e-9, 'x extent'); // 2.5708
  near(wt.project([0, 90])[1], Math.PI / 2, 1e-9, 'y extent');        // 1.5708
  near(wt.project([0, -90])[1], -Math.PI / 2, 1e-9);
  near(wt.project([-60, 30])[0], -wt.project([60, 30])[0], 1e-12); // symmetric
  near(wt.project([60, -30])[1], -wt.project([60, 30])[1], 1e-12);
});

test('null outside the outline', () => {
  assert.equal(wt.invert([2.7, 0]), null);                 // past the east tip (2.5708)
  assert.equal(wt.invert([0, 1.6]), null);                 // above the pole
  assert.equal(wt.invert([2.5, 1.4]), null);               // the corner: outside
  assert.equal(wt.invert([-2.5, -1.4]), null);
  assert.equal(wt.invert([NaN, 0]), null);
  assert.equal(wt.invert([Infinity, 0]), null);
  assert.ok(wt.invert([2.5, 0]));                          // just inside the east tip
  assert.ok(wt.invert([0, 1.5]));
});

test('convergence count is bounded', () => {
  let worst = 0;
  for (let lon = -180; lon <= 180; lon += 10) {
    for (let lat = -90; lat <= 90; lat += 5) {
      const [x, y] = wt.project([lon, lat]);
      const r = solve(x, y);
      assert.ok(r.ok);
      worst = Math.max(worst, r.iterations);
    }
  }
  assert.ok(worst <= 25, `worst ${worst}`);
  assert.ok(worst <= 15, `worst ${worst}`);
});

test('robust on random points: never throws, inside gives a finite lon/lat that projects back', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 3000; i++) {
    const x = (rnd() * 2 - 1) * 2.8, y = (rnd() * 2 - 1) * 1.7;
    const r = wt.invert([x, y]);
    if (!r) continue;
    assert.ok(Number.isFinite(r[0]) && Number.isFinite(r[1]));
    const [bx, by] = wt.project(r);
    near(bx, x, 1e-6); near(by, y, 1e-6);
  }
});
