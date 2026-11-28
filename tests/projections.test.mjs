import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROJECTIONS, normaliseProjection, wrapLon, centred, centreLongitude, buildProjection } from '../js/map/projections/index.js';
import ee from '../js/map/projections/equal-earth.js';
import { near } from './helpers/util.mjs';

test('wrapLon folds into [−180, 180)', () => {
  assert.equal(wrapLon(180), -180);
  assert.equal(wrapLon(-180), -180);
  assert.equal(wrapLon(190), -170);
  assert.equal(wrapLon(-190), 170);
  assert.equal(wrapLon(725), 5);
});

test('normaliseProjection falls back to Equal Earth', () => {
  assert.equal(normaliseProjection('equal-earth'), 'equal-earth');
  for (const bad of [undefined, null, 'globe', 7, '__proto__']) assert.equal(normaliseProjection(bad), 'equal-earth');
  for (const id of Object.keys(PROJECTIONS)) assert.equal(PROJECTIONS[id].name, id);
});

test('centred with lon0 = 0 is the projection itself', () => {
  assert.equal(centred(ee, 0), ee);
});

test('centred puts lon0 at x = 0 and round-trips', () => {
  const c = centred(ee, 139.5);
  near(c.project([139.5, 30])[0], 0, 1e-12);
  near(c.project([139.5, 30])[1], ee.project([0, 30])[1], 1e-12);
  for (const lon of [-179, -120, 0, 100, 139.5, 179.9]) for (const lat of [-80, -10, 0, 45, 85]) {
    const [l2, p2] = c.invert(c.project([lon, lat]));
    near(wrapLon(l2 - lon), 0, 1e-6);
    near(p2, lat, 1e-6);
  }
});

test('centred wraps: the seam moves to lon0 ± 180', () => {
  const c = centred(ee, 100);
  assert.ok(c.project([-79, 0])[0] < 0 && c.project([-81, 0])[0] > 0); // east of the seam is on the far left
  near(c.project([-80, 0])[0], -ee.project([180, 0])[0], 1e-9);
  assert.ok(c.project([170, 0])[0] > 0);
  assert.ok(c.project([10, 0])[0] < 0);
});

test('centred invert is NaN outside the outline', () => {
  const c = centred(ee, 100);
  const [lon, lat] = c.invert([5, 0]);
  assert.ok(Number.isNaN(lon) && Number.isNaN(lat));
});

test('centreLongitude: the largest polygon\'s area centroid', () => {
  const sq = (x0, y0, x1, y1) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
  const c = { polygons: [sq(0, 0, 2, 2), sq(100, 0, 110, 10)] };
  near(centreLongitude(c), 105, 1e-9);
  near(centreLongitude({ polygons: [sq(170, 0, 200, 10)] }), -175, 1e-9); // unrolled past 180 → wrapped
  assert.equal(centreLongitude({ polygons: [] }), 0);
});

test('buildProjection', () => {
  assert.equal(buildProjection('nope'), ee);
  const sq = [[[10, 0], [20, 0], [20, 10], [10, 10], [10, 0]]];
  near(buildProjection('equal-earth', { polygons: [sq] }).project([15, 0])[0], 0, 1e-9);
});

test('a centred projection has the world size of the projection it turns', async () => {
  const vp = await import('../js/map/viewport.js');
  const c = centred(ee, 138);
  assert.deepEqual(vp.worldSize(c), vp.worldSize(ee));
  assert.equal(c.base, ee);
});
