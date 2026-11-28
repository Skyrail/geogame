import { test } from 'node:test';
import assert from 'node:assert/strict';
import ee from '../js/map/projections/equal-earth.js';
import * as vp from '../js/map/viewport.js';
import { clientToLonLat } from '../js/map/hit-test.js';

const CW = 1440, CH = 800;
const near = (a, b, tol, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} vs ${b}`);

// Pixel where a lon/lat appears in the middle copy for a given view.
function pixelOf(state, lon, lat, copy = 0) {
  const [x, y] = ee.project([lon, lat]);
  return vp.mapToClient(state, CW, CH, x * 100 + copy * vp.W, -y * 100);
}

test('London lands at about −0.1, 51.5', () => {
  const s = { cx: 0, cy: -40, zoom: 4 };
  const [px, py] = pixelOf(s, -0.1, 51.5);
  const [lon, lat] = clientToLonLat(s, CW, CH, px, py, ee);
  near(lon, -0.1, 1e-6);
  near(lat, 51.5, 1e-6);
});

test('clicks in the left and right copies give the same lon/lat as the middle copy', () => {
  const s = { cx: 0, cy: 0, zoom: 1 };
  const mid = clientToLonLat(s, CW, CH, ...pixelOf(s, 100, 20), ee);
  for (const copy of [-1, 1]) {
    const [px, py] = pixelOf({ cx: copy * vp.W * 0.4, cy: 0, zoom: 1 }, 100, 20, copy);
    const got = clientToLonLat({ cx: copy * vp.W * 0.4, cy: 0, zoom: 1 }, CW, CH, px, py, ee);
    near(got[0], mid[0], 1e-6);
    near(got[1], mid[1], 1e-6);
  }
});

test('outside the Equal Earth outline gives null', () => {
  const s = { cx: 0, cy: 0, zoom: 1 };
  // top-left corner of the window at zoom 1 is far outside the outline (pole at the edge of the map)
  assert.equal(clientToLonLat(s, CW, CH, 5, 5, ee), null);
  assert.equal(clientToLonLat(s, CW, CH, CW - 5, CH - 5, ee), null);
});

test('inside the outline gives a lon/lat', () => {
  assert.notEqual(clientToLonLat({ cx: 0, cy: 0, zoom: 1 }, CW, CH, CW / 2, CH / 2, ee), null);
});
