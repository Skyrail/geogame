import { test } from 'node:test';
import assert from 'node:assert/strict';
import ee from '../js/map/projections/equal-earth.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('round trip invert(project(p)) ≈ p', () => {
  for (let lon = -180; lon <= 180; lon += 15) {
    for (let lat = -85; lat <= 85; lat += 15) {
      const [rl, rt] = ee.invert(ee.project([lon, lat]));
      near(rl, lon, 1e-6, `lon at [${lon}, ${lat}]`);
      near(rt, lat, 1e-6, `lat at [${lon}, ${lat}]`);
    }
  }
});

test('project([0, 0]) is the origin', () => {
  const [x, y] = ee.project([0, 0]);
  near(x, 0, 1e-12);
  near(y, 0, 1e-12);
});

test('equator points have y = 0', () => {
  for (let lon = -180; lon <= 180; lon += 30) near(ee.project([lon, 0])[1], 0, 1e-12);
});

test('extent matches documented values', () => {
  near(ee.project([180, 0])[0], 2.7066, 1e-3, 'x extent');
  near(ee.project([0, 90])[1], 1.3173, 1e-3, 'y extent');
  near(ee.project([0, -90])[1], -1.3173, 1e-3, 'south pole');
});
