import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderTile, mipFor } from '../tools/terrain-tile.mjs';
import { buildProjection } from '../js/map/projections/index.js';
import { worldSize } from '../js/map/viewport.js';
import { tileRect } from '../js/map/tiles.js';

// A made-up source picture where every pixel's colour says where it is: red = longitude, green = latitude (both 0..255), blue = 128.
// So a rendered pixel's colour tells us which longitude and latitude it sampled, and we can compare that with the projection run backwards.
const SW = 720, SH = 360;
const picture = () => {
  const data = new Uint8Array(SW * SH * 3);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    const o = (y * SW + x) * 3;
    data[o] = Math.round(((x + 0.5) / SW) * 255); data[o + 1] = Math.round(((SH - y - 0.5) / SH) * 255); data[o + 2] = 128;
  }
  return data;
};
const mips = [{ data: picture(), w: SW, h: SH }];
const SIZE = 64;
const tile = (projection, z, x, y, opts = {}) => renderTile({ projection, z, x, y, mips, size: SIZE, ...opts });
const px = (t, i, j) => { const o = (j * SIZE + i) * 4; return [t.data[o], t.data[o + 1], t.data[o + 2], t.data[o + 3]]; };

// The longitude/latitude a rendered pixel should show, from the projection run backwards.
function expected(projection, z, x, y, i, j) {
  const [W, H] = worldSize(projection);
  const r = tileRect(W, H, z, x, y);
  const ll = projection.invert([(r.x + ((i + 0.5) / SIZE) * r.w) / 100, -(r.y + ((j + 0.5) / SIZE) * r.h) / 100]);
  return ll && Number.isFinite(ll[0]) && Math.abs(ll[0]) <= 180.0001 ? ll : null;
}

for (const [id, centre] of [['mercator', null], ['winkel-tripel', null], ['winkel-tripel', 'pacific'], ['mercator', 'pacific']]) {
  const p = buildProjection(id, centre);
  test(`${id}${centre ? ` (${centre})` : ''}: each pixel shows the longitude and latitude the projection says (colour = position)`, () => {
    for (const [z, x, y] of [[1, 0, 0], [1, 1, 0], [2, 1, 1], [2, 2, 2], [3, 4, 3]]) {
      const t = tile(p, z, x, y);
      let checked = 0;
      for (let j = 0; j < SIZE; j += 3) for (let i = 0; i < SIZE; i += 3) {
        const ll = expected(p, z, x, y, i, j);
        const [r, g, , a] = px(t, i, j);
        if (ll && Math.abs(ll[0]) > 178.5) continue; // this made-up picture jumps from 255 to 0 at the seam, where a real one is continuous
        if (!ll) { assert.equal(a, 0, `outside the outline at ${z}/${x}/${y} ${i},${j}`); continue; }
        assert.equal(a, 255);
        const lon = (((ll[0] + 180) / 360) * 255), lat = (((ll[1] + 90) / 180) * 255);
        const dLon = Math.min(Math.abs(r - lon), 255 - Math.abs(r - lon)); // longitude wraps
        assert.ok(dLon <= 2.5 && Math.abs(g - lat) <= 2.5, `${z}/${x}/${y} ${i},${j}: got ${r},${g} want ${lon.toFixed(1)},${lat.toFixed(1)}`);
        checked++;
      }
      assert.ok(checked > 50 || (id === 'winkel-tripel' && checked > 5), `${z}/${x}/${y} checked ${checked}`);
    }
  });

  test(`${id}${centre ? ` (${centre})` : ''}: interpolating the inverse gives the same picture as solving every pixel (within a pixel)`, () => {
    for (const [z, x, y] of [[2, 1, 1], [2, 2, 0], [3, 3, 2]]) {
      const fast = tile(p, z, x, y), exact = tile(p, z, x, y, { block: 1 });
      let worst = 0;
      for (let k = 0; k < fast.data.length; k += 4) {
        assert.equal(fast.data[k + 3], exact.data[k + 3], 'same outline'); // the same pixels are inside
        if (!exact.data[k + 3]) continue;
        const near = (o) => k + o >= 0 && k + o < exact.data.length && Math.abs(exact.data[k + o] - exact.data[k]) > 40;
        if (near(-4) || near(4) || near(-SIZE * 4) || near(SIZE * 4)) continue; // on the made-up picture's jump at the seam
        const dLon = Math.min(Math.abs(fast.data[k] - exact.data[k]), 255 - Math.abs(fast.data[k] - exact.data[k]));
        worst = Math.max(worst, dLon, Math.abs(fast.data[k + 1] - exact.data[k + 1]));
      }
      assert.ok(worst <= 2, `${z}/${x}/${y}: worst difference ${worst}`);
      assert.equal(exact.exactCells, 1);
    }
  });
}

test('the interpolation does the work: most blocks of an ordinary tile are not solved exactly', () => {
  const p = buildProjection('mercator');
  const t = tile(p, 3, 4, 3);
  assert.ok(t.exactCells / t.cells < 0.1, `${t.exactCells} of ${t.cells}`);
});

test('across the east–west seam the longitude wraps round instead of sweeping through the whole picture', () => {
  const p = buildProjection('mercator'); // the seam is at the left and right edges: x = 0 column at level 1 starts at −180°
  const t = tile(p, 1, 1, 0); // the right half of the world: ends at +180°
  const [r1] = px(t, SIZE - 1, 10), [r0] = px(t, SIZE - 2, 10);
  assert.ok(r1 >= 250 && Math.abs(r1 - r0) < 6); // near 180°: red is near its maximum, and changes smoothly
  const pc = buildProjection('mercator', 'pacific'); // centred on 150°E: the seam is in the middle of the picture
  const left = tile(pc, 1, 0, 0), right = tile(pc, 1, 1, 0);
  const a = px(left, SIZE - 1, 20)[0], b = px(right, 0, 20)[0]; // two neighbouring pixels, either side of the middle (150°E)
  assert.ok(Math.abs(a - b) < 6, `${a} vs ${b}`);
});

test('the whole world is one tile at level 0; outside Winkel Tripel\'s oval is transparent, inside is opaque', () => {
  const p = buildProjection('winkel-tripel');
  const t = tile(p, 0, 0, 0);
  assert.equal(px(t, 0, 0)[3], 0);                    // a corner of the rectangle is outside the oval
  assert.equal(px(t, SIZE - 1, SIZE - 1)[3], 0);
  assert.equal(px(t, SIZE / 2, Math.floor(SIZE / 3))[3], 255);    // the middle is the world
  const m = tile(buildProjection('mercator'), 0, 0, 0);
  assert.equal(px(m, 0, 0)[3], 255);                  // Mercator fills its rectangle
});

test('a coarse tile samples a mip: the one whose pixels are about the tile\'s size', () => {
  const m = [{ w: 21600 }, { w: 10800 }, { w: 5400 }, { w: 2700 }, { w: 1350 }, { w: 675 }];
  assert.equal(mipFor(m, 5, 512).w, 21600);  // 21600 / 32 / 512 = 1.3 source px per tile px: the full picture
  assert.equal(mipFor(m, 4, 512).w, 10800);  // 2.6
  assert.equal(mipFor(m, 2, 512).w, 2700);   // 10.5
  assert.equal(mipFor(m, 0, 512).w, 675);    // 42: the coarsest there is
});
