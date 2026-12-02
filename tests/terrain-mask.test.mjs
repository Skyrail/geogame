import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countryMask, landTiles } from '../tools/terrain-mask.mjs';
import { buildProjection } from '../js/map/projections/index.js';
import { worldSize } from '../js/map/viewport.js';
import { countries } from './helpers/data.mjs';

const ring = (lon0, lat0, lon1, lat1) => [[lon0, lat0], [lon1, lat0], [lon1, lat1], [lon0, lat1], [lon0, lat0]];

test('the country mask is white over a country and black elsewhere, with rings past 180° wrapped round', async () => {
  const toy = [
    { id: 'AAA', polygons: [[ring(0, 0, 10, 10)]] },                     // lon 0..10, lat 0..10
    { id: 'BBB', polygons: [[ring(175, -20, 190, -10)]] },               // crosses the seam: 175..190 (= −170)
  ];
  const m = await countryMask(toy, 720); // 0.5° a pixel
  const at = (lon, lat) => m.data[Math.floor((90 - lat) / 0.5) * m.w + Math.floor((lon + 180) / 0.5)];
  assert.ok(at(5, 5) > 200);
  assert.ok(at(50, 5) < 50);
  assert.ok(at(180, -15) > 200 && at(-175, -15) > 200 && at(177, -15) > 200); // both sides of the seam
  assert.ok(at(-100, 60) < 50);
});

test('the real countries leave Antarctica, the Arctic Ocean and mid-ocean empty, and mark a small island', async () => {
  const m = await countryMask(countries, 2880); // 0.125° a pixel
  const at = (lon, lat) => m.data[Math.floor((90 - lat) / 0.125) * m.w + Math.floor((lon + 180) / 0.125)];
  assert.ok(at(2, 47) > 200);     // France
  assert.ok(at(135, -25) > 200);  // Australia
  assert.ok(at(20, -80) < 50);    // Antarctica is not a country
  assert.ok(at(0, 88) < 50);      // the Arctic Ocean
  assert.ok(at(-140, 0) < 50);    // the Pacific
});

test('tiles over land are kept with a ring of neighbours; open sea and the poles are not', () => {
  const projection = buildProjection('winkel-tripel');
  const [W, H] = worldSize(projection);
  // A toy mask: land only in a 20° square at lon 0..20, lat 0..20 (1° a pixel).
  const w = 360, h = 180, data = new Uint8Array(w * h);
  for (let lat = 0; lat < 20; lat++) for (let lon = 0; lon < 20; lon++) data[(90 - lat - 1) * w + (180 + lon)] = 255;
  const tight = landTiles({ projection, W, H, z: 4, mask: { data, w, h }, margin: 0 });
  const wide = landTiles({ projection, W, H, z: 4, mask: { data, w, h }, margin: 1 });
  assert.ok(tight.size >= 1 && tight.size <= 4, `${tight.size} tiles`);        // 20° is about one or two 22.5° tiles across
  assert.ok(wide.size > tight.size && wide.size <= 9 * tight.size);
  for (const k of tight) assert.ok(wide.has(k));
  assert.ok(wide.size < 40);                                                   // of 160 tiles: nothing like the whole level
  const t = W / 16; // the tile that holds (lon 5, lat 5)
  const [px, py] = projection.project([5, 5]);
  assert.ok(tight.has(`${Math.floor((px * 100 + W / 2) / t)},${Math.floor((-py * 100 + H / 2) / t)}`));
  assert.ok(!wide.has('0,0') && !wide.has('15,9')); // the corners (a pole and the date line)
});

test('a Pacific-centred projection puts the same land in different tiles', () => {
  const [W, H] = worldSize(buildProjection('winkel-tripel'));
  const w = 360, h = 180, data = new Uint8Array(w * h);
  for (let lat = 0; lat < 10; lat++) for (let lon = 0; lon < 10; lon++) data[(90 - lat - 1) * w + (180 + lon)] = 255; // near Greenwich
  const greenwich = landTiles({ projection: buildProjection('winkel-tripel'), W, H, z: 4, mask: { data, w, h }, margin: 0 });
  const pacific = landTiles({ projection: buildProjection('winkel-tripel', 'pacific'), W, H, z: 4, mask: { data, w, h }, margin: 0 });
  assert.ok(greenwich.size >= 1 && pacific.size >= 1);
  assert.notDeepEqual([...greenwich].sort(), [...pacific].sort());
});
