import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dissolvePolygons } from '../tools/dissolve.mjs';

const sq = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const area = (ring) => { let s = 0; for (let i = 0; i < ring.length - 1; i++) s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]; return s / 2; };
const total = (polys) => polys.reduce((s, p) => s + p.reduce((t, r, i) => t + (i ? -1 : 1) * Math.abs(area(r)), 0), 0);

test('two neighbours become one outline (Somalia and Somaliland): no shared border is left', () => {
  const { polygons, joined } = dissolvePolygons([[sq(0, 0, 2, 2)], [sq(2, 0, 4, 2)]]);
  assert.equal(joined, 1);
  assert.equal(polygons.length, 1);
  assert.equal(total(polygons), 8);
  const pts = polygons[0][0].map((p) => p.join());
  assert.ok(!pts.includes('2,2') || !pts.includes('2,0') || pts.filter((p) => p === '2,0').length <= 1); // no zig-zag along the old border
  assert.equal(polygons[0].length, 1); // no hole
});

test('a piece that fills a hole (Baikonur in Kazakhstan) leaves a plain polygon with no hole', () => {
  const host = [sq(0, 0, 10, 10), sq(4, 4, 6, 6).reverse()];
  const { polygons, joined } = dissolvePolygons([host, [sq(4, 4, 6, 6)]]);
  assert.equal(joined, 1);
  assert.equal(polygons.length, 1);
  assert.equal(polygons[0].length, 1);
  assert.equal(total(polygons), 100);
});

test('several pieces in a chain join into one (Cyprus and its bases)', () => {
  const { polygons } = dissolvePolygons([[sq(0, 0, 2, 2)], [sq(2, 0, 4, 2)], [sq(4, 0, 6, 2)]]);
  assert.equal(polygons.length, 1);
  assert.equal(total(polygons), 12);
});

test('pieces that share no edge are left exactly as they are, in the same order', () => {
  const a = [sq(0, 0, 1, 1)], b = [sq(5, 5, 6, 6)];
  const r = dissolvePolygons([a, b]);
  assert.equal(r.joined, 0);
  assert.deepEqual(r.polygons, [a, b]);
});

test('pieces that only touch at a corner, or whose edges do not match, are not joined', () => {
  assert.equal(dissolvePolygons([[sq(0, 0, 1, 1)], [sq(1, 1, 2, 2)]]).joined, 0);
  assert.equal(dissolvePolygons([[sq(0, 0, 2, 2)], [sq(2, 0.5, 4, 2.5)]]).joined, 0);
});

test('winding does not matter, and an island elsewhere in the group is kept', () => {
  const cw = sq(2, 0, 4, 2).reverse();
  const { polygons } = dissolvePolygons([[sq(0, 0, 2, 2)], [cw], [sq(10, 10, 11, 11)]]);
  assert.equal(polygons.length, 2);
  assert.equal(total(polygons), 9);
});
