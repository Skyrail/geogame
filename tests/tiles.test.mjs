import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TILE_PX, tileSize, gridSize, levelFor, tileRect, visibleTiles, partOfAncestor, tileKey } from '../js/map/tiles.js';
import { worldSize } from '../js/map/viewport.js';
import { buildProjection } from '../js/map/projections/index.js';

const [W, H] = worldSize(buildProjection('winkel-tripel')); // about 514 × 314

test('level z has 2^z columns, tiles square in map units, and rows enough to cover the height', () => {
  assert.equal(tileSize(512, 3), 64);
  assert.deepEqual(gridSize(W, H, 0), { cols: 1, rows: 1 });
  assert.deepEqual(gridSize(W, H, 1), { cols: 2, rows: 2 }); // 314 / 257 = 1.2 → 2
  assert.deepEqual(gridSize(W, H, 4), { cols: 16, rows: 10 }); // 314 / 32.1 = 9.8 → 10
  const [mw, mh] = worldSize(buildProjection('mercator'));
  assert.equal(gridSize(mw, mh, 4).rows, 16); // Mercator is about square
  for (const z of [0, 1, 2, 3, 4, 5]) { const g = gridSize(W, H, z); assert.ok(g.rows * tileSize(W, z) >= H - 1e-6); assert.ok((g.rows - 1) * tileSize(W, z) < H); }
});

test('the level follows the zoom: tiles show at about their own pixel size, never finer than the cap', () => {
  assert.equal(levelFor(W, 1, 4), 1);              // the whole world 514 px wide: level 1 is 1024 px across, 2 tiles of ~512
  assert.equal(levelFor(W, 2560 / W, 5), 3);       // a 2560 px (retina) wide world
  assert.equal(levelFor(W, 0.0001, 4), 0);         // never below 0
  assert.equal(levelFor(W, 100, 4), 4);            // zoomed in far: capped, the tiles are drawn larger
  assert.equal(levelFor(W, 100, 3), 3);            // the light cap
  let last = 0;
  for (let s = 0.5; s < 50; s *= 1.3) { const z = levelFor(W, s, 6); assert.ok(z >= last); last = z; } // finer as you zoom in
  assert.equal(TILE_PX, 512);
});

test('a tile\'s rectangle is in map units from the world\'s top-left corner, shifted for a wrap copy', () => {
  const r = tileRect(W, H, 2, 1, 1);
  assert.ok(Math.abs(r.x - (-W / 2 + W / 4)) < 1e-9 && Math.abs(r.y - (-H / 2 + W / 4)) < 1e-9);
  assert.ok(Math.abs(r.w - W / 4) < 1e-9 && r.w === r.h);
  assert.equal(tileRect(W, H, 2, 1, 1, W).x, r.x + W);
});

test('visible tiles: the whole world at level 0 is one tile; a window picks just its tiles', () => {
  assert.deepEqual(visibleTiles(W, H, 0, [-W / 2, -H / 2, W, H]), [{ x: 0, y: 0, dx: 0 }]);
  // The middle of the world at level 2: columns 1 and 2, rows 0 and 1 (the grid is 4 × 2)
  const mid = visibleTiles(W, H, 2, [-W / 8, -H / 8, W / 4, H / 4]);
  assert.deepEqual(mid.map((t) => `${t.x},${t.y}`).sort(), ['1,0', '1,1', '2,0', '2,1']);
  assert.ok(mid.every((t) => t.dx === 0));
  assert.deepEqual(visibleTiles(W, H, 2, [0, H, 10, 10]), []); // below the world
});

test('a view over the east–west seam gets tiles from two world copies; far off to the side none', () => {
  const t = visibleTiles(W, H, 2, [W / 2 - 20, -H / 4, 60, H / 2]);
  assert.deepEqual([...new Set(t.map((x) => x.dx))].sort((a, b) => a - b), [0, W]); // the last column, and the first one of the next copy
  assert.ok(t.some((x) => x.dx === 0 && x.x === 3) && t.some((x) => x.dx === W && x.x === 0));
  assert.deepEqual(visibleTiles(W, H, 2, [5 * W, 0, 10, 10]), []);
});

test('an ancestor stands in for a tile: which part of it, and the key', () => {
  assert.deepEqual(partOfAncestor(5, 2, 1), { sx: 0.5, sy: 0, s: 0.5 });
  assert.deepEqual(partOfAncestor(6, 3, 2), { sx: 0.5, sy: 0.75, s: 0.25 });
  assert.deepEqual(partOfAncestor(3, 3, 0), { sx: 0, sy: 0, s: 1 });
  assert.equal(tileKey(3, 4, 2), '3/4/2');
});

// --- sparse levels: the finest level only exists over countries
import { tileExists, existingAncestor, sparseColumns } from '../js/map/tiles.js';

test('sparse columns: tiles become runs of rows per column, sorted, with gaps kept', () => {
  const tiles = [{ x: 3, y: 5 }, { x: 1, y: 2 }, { x: 3, y: 6 }, { x: 3, y: 8 }, { x: 1, y: 3 }, { x: 1, y: 3 }];
  assert.deepEqual(sparseColumns(tiles), { 1: [[2, 3]], 3: [[5, 6], [8, 8]] });
  assert.deepEqual(sparseColumns([]), {});
});

test('a tile exists up to the complete levels, and beyond them only where the meta lists it', () => {
  const meta = { dense: 5, sparse: { 6: { 10: [[4, 6], [9, 9]] } } };
  assert.equal(tileExists(null, 7, 0, 0), true);       // no meta: everything is taken to exist
  assert.equal(tileExists(meta, 5, 31, 31), true);     // a complete level
  assert.equal(tileExists(meta, 6, 10, 5), true);
  assert.equal(tileExists(meta, 6, 10, 9), true);
  assert.equal(tileExists(meta, 6, 10, 7), false);     // a gap in the column
  assert.equal(tileExists(meta, 6, 11, 5), false);     // a column with nothing
  assert.equal(tileExists(meta, 7, 20, 10), false);    // a level that has no list
});

test('the nearest existing ancestor: 0 when the tile itself is there, else how many levels up', () => {
  const meta = { dense: 5, sparse: { 6: { 10: [[4, 6]] } } };
  assert.equal(existingAncestor(meta, 6, 10, 5), 0);
  assert.equal(existingAncestor(meta, 6, 10, 8), 1);   // not built: its parent at level 5 is
  assert.equal(existingAncestor(meta, 7, 20, 11), 1);  // its parent at level 6 is built
  assert.equal(existingAncestor(meta, 7, 20, 15), 2);  // level 7 isn't built anywhere and its parent isn't either: two up
  assert.equal(existingAncestor(null, 6, 0, 0), 0);
  assert.equal(existingAncestor({ dense: 0, sparse: {} }, 3, 5, 5), 3); // only level 0 exists
});
