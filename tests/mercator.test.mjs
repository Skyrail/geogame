import { test } from 'node:test';
import assert from 'node:assert/strict';
import merc from '../js/map/projections/mercator.js';
import { near } from './helpers/util.mjs';

test('round trip on a grid, lat ±84', () => {
  for (let lon = -180; lon <= 180; lon += 15) {
    for (let lat = -84; lat <= 84; lat += 6) {
      const [rl, rt] = merc.invert(merc.project([lon, lat]));
      near(rl, lon, 1e-9, `lon at [${lon}, ${lat}]`);
      near(rt, lat, 1e-9, `lat at [${lon}, ${lat}]`);
    }
  }
});

test('known values', () => {
  near(merc.project([0, 0])[0], 0, 1e-12);
  near(merc.project([0, 0])[1], 0, 1e-12);
  near(merc.project([180, 0])[0], Math.PI, 1e-12);
  near(merc.project([0, 45])[1], 0.8813736, 1e-6); // ln(tan(67.5°))
  near(merc.project([90, 0])[0], Math.PI / 2, 1e-12);
});

test('y is odd, x is linear in longitude', () => {
  near(merc.project([10, -30])[1], -merc.project([10, 30])[1], 1e-12);
  near(merc.project([40, 20])[0], 2 * merc.project([20, 20])[0], 1e-12);
});

test('the extent: π wide at lon ±180, ±y(85°) tall, and the poles clamp', () => {
  near(merc.project([0, 85])[1], 3.1313, 1e-3);
  assert.equal(merc.maxLat, 85);
  assert.equal(merc.project([0, 90])[1], merc.project([0, 85])[1]);
  assert.equal(merc.project([0, -90])[1], merc.project([0, -85])[1]);
});

test('invert outside the map is null', () => {
  assert.equal(merc.invert([0, 3.2]), null);
  assert.equal(merc.invert([0, -3.2]), null);
  assert.equal(merc.invert([3.2, 0]), null);
  assert.equal(merc.invert([NaN, 0]), null);
  assert.ok(merc.invert([3.1, 3.1]));
});
