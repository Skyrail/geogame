import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import equalEarth from '../js/map/projections/equal-earth.js';
import { W, H } from '../js/map/viewport.js';
import { REGION_IDS, countriesInRegion } from '../js/regions.js';
import { REGION_FRAMES, regionFrame, frameToBox, smallestSpan } from '../js/map/region-view.js';

const { countries } = JSON.parse(readFileSync(new URL('../data/countries.json', import.meta.url)));
const frame = (id, frames) => regionFrame(countriesInRegion(countries, id), id, equalEarth, frames);
const valid = ([x0, y0, x1, y1]) => [x0, y0, x1, y1].every(Number.isFinite) && x1 > x0 && y1 > y0;

test('World (null or unknown id) has no frame', () => {
  assert.equal(regionFrame(countries, null, equalEarth), null);
  assert.equal(regionFrame(countries, undefined, equalEarth), null);
  assert.equal(regionFrame([], 'europe', equalEarth), null);
});

test('every continent and region has a valid frame', () => {
  for (const id of REGION_IDS) assert.ok(valid(frame(id)), `${id} frame is not a valid box: ${frame(id)}`);
});

test('Europe, Africa and Western Africa are smaller than the world', () => {
  for (const id of ['europe', 'africa', 'western-africa']) {
    const [x0, y0, x1, y1] = frame(id);
    assert.ok(x1 - x0 < W && y1 - y0 < H, `${id} is as big as the world`);
  }
  const [x0, , x1] = frame('western-africa');
  assert.ok(x1 - x0 < W / 4);
});

test('wrap: micronesia-polynesia and oceania are narrower than half the world, using the automatic frame', () => {
  for (const id of ['micronesia-polynesia', 'oceania']) {
    assert.ok(!(id in REGION_FRAMES), `${id} should stay automatic for this check`);
    const [x0, , x1] = frame(id);
    assert.ok(x1 - x0 < W / 2, `${id} spans ${((x1 - x0) / W).toFixed(2)} of the world`);
    assert.ok(x1 > W / 2, `${id} should run past the antimeridian`); // start at the western edge, end past +W/2
  }
});

test('every automatic frame is narrower than 60% of the world', () => {
  for (const id of REGION_IDS) assert.ok(frame(id, {})[2] - frame(id, {})[0] < 0.6 * W, `${id} automatic frame is too wide`);
});

test('a manual frame wins when present; ids without one are automatic', () => {
  const manual = { africa: [0, 0, 10, 10] };
  assert.deepEqual(frame('africa', manual), frameToBox([0, 0, 10, 10], equalEarth));
  assert.deepEqual(frame('asia', manual), frame('asia', {}));
});

test('manual frame across the antimeridian (lon1 > 180) is contiguous', () => {
  const [x0, , x1] = frameToBox([150, -30, 200, 10], equalEarth);
  assert.ok(x1 > x0 && x1 - x0 < W / 3);
});

test('every REGION_FRAMES key is a real id and gives a valid box', () => {
  for (const id of Object.keys(REGION_FRAMES)) {
    assert.ok(REGION_IDS.includes(id), `REGION_FRAMES has unknown id "${id}"`);
    assert.ok(valid(frame(id)));
  }
});

test('smallestSpan: plain, wrapped and single intervals', () => {
  assert.deepEqual(smallestSpan([[-10, 5]]), [-10, 5]);
  assert.deepEqual(smallestSpan([[-10, 5], [20, 30]]), [-10, 30]);
  const [a, b] = smallestSpan([[W / 2 - 10, W / 2 - 2], [-W / 2 + 3, -W / 2 + 12]]); // either side of the seam
  assert.equal(a, W / 2 - 10);
  assert.ok(Math.abs(b - (W / 2 + 12)) < 1e-9);
});

// A fake country: one big polygon, plus an optional far-away tiny one (an overseas part).
const square = (lon, lat, size) => [[[lon, lat], [lon + size, lat], [lon + size, lat + size], [lon, lat + size], [lon, lat]]];
test('only the largest polygon counts, so overseas parts do not stretch the frame', () => {
  const home = { id: 'AAA', polygons: [square(10, 10, 10), square(-60, -10, 1)] };
  const withFar = regionFrame([home], 'x', equalEarth, {});
  const without = regionFrame([{ id: 'AAA', polygons: [square(10, 10, 10)] }], 'x', equalEarth, {});
  assert.deepEqual(withFar, without);
});

test('fake islands either side of ±180 give a narrow frame', () => {
  const east = { id: 'EEE', polygons: [square(170, -5, 8)] };
  const west = { id: 'WWW', polygons: [square(-178, -5, 8)] };
  const [x0, , x1] = regionFrame([east, west], 'x', equalEarth, {});
  assert.ok(x1 - x0 < W / 10, 'not framed as the whole world');
});
