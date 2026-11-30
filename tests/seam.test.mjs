import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unroll, cutRing } from '../js/map/seam.js';
import { countries, country } from './helpers/data.mjs';
import { near } from './helpers/util.mjs';

const area = (r) => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(s) / 2; };
const total = (pieces) => pieces.reduce((s, r) => s + area(r), 0);
const box = (lon0, lon1, lat0, lat1) => [[lon0, lat0], [lon1, lat0], [lon1, lat1], [lon0, lat1], [lon0, lat0]];
const xs = (pieces) => pieces.flatMap((r) => r.map((p) => p[0]));

test('a ring that stays inside comes back whole, with lon0 = 0 unchanged', () => {
  const r = box(10, 20, 0, 5);
  assert.deepEqual(cutRing(r, 0), [r]);
});

test('centring moves the ring: lon0 is subtracted', () => {
  const [piece] = cutRing(box(100, 110, 0, 5), 105);
  assert.deepEqual(piece.map((p) => p[0]).sort((a, b) => a - b), [-5, -5, -5, 5, 5]);
});

test('a ring crossing the seam is cut in two, areas preserved (lon0 = 0, unrolled past 180)', () => {
  const r = box(170, 190, 10, 20); // 20° wide, 10° tall → 200
  const pieces = cutRing(r, 0);
  assert.equal(pieces.length, 2);
  near(total(pieces), 200, 1e-9);
  for (const x of xs(pieces)) assert.ok(x >= -180 && x <= 180);
  const east = pieces.find((p) => p.every(([x]) => x >= 0)), west = pieces.find((p) => p.every(([x]) => x <= 0));
  near(area(east), 100, 1e-9); near(area(west), 100, 1e-9);
  assert.ok(east.some(([x]) => x === 180) && west.some(([x]) => x === -180));
});

test('a seam elsewhere: the same ring is whole when the seam moves away, in two when it runs through it', () => {
  const r = box(170, 190, 10, 20);
  assert.equal(cutRing(r, 180).length, 1);
  assert.equal(cutRing(r, 0).length, 2);
  assert.equal(cutRing(box(0, 20, 0, 10), 100).length, 1); // the seam is at −80°, far from 0–20
});

test('a ring written with a split at ±180 (old style) is one ring either way', () => {
  const r = box(-10, 10, 0, 5);
  assert.equal(cutRing(r, 180).length, 2); // the seam is at 0°, through the ring
  near(total(cutRing(r, 180)), 100, 1e-9);
});

test('a concave ring that crosses the seam twice keeps its area', () => {
  // A "U" whose two arms stick out across lon 180.
  const u = [[170, 0], [190, 0], [190, 20], [185, 20], [185, 5], [175, 5], [175, 20], [170, 20], [170, 0]];
  near(total(cutRing(u, 0)), area(u), 1e-9);
  near(total(cutRing(u, 100)), area(u), 1e-9);
});

test('a ring round the pole is closed along the pole', () => {
  const ring = [[-180, -80], [-90, -80], [0, -80], [90, -80], [180, -80]]; // a latitude circle: first and last 360° apart
  const [piece] = cutRing([...ring, ring[0]], 0);
  assert.ok(piece.some(([, y]) => y === -90));
  near(area(piece), 360 * 10, 1e-6); // the cap from −90 to −80
});

test('unroll keeps consecutive vertices within 180° of each other', () => {
  const pts = unroll(box(170, 190, 0, 5), 0);
  for (let i = 1; i < pts.length; i++) assert.ok(Math.abs(pts[i][0] - pts[i - 1][0]) <= 180);
  assert.equal(unroll([[179, 0], [-179, 0], [-179, 5], [179, 5], [179, 0]], 0)[1][0], 181); // an old split-style jump is smoothed over
});

test('real data: no country has a jump over 180° between neighbours, and Russia runs past 180', () => {
  for (const c of countries) for (const poly of c.polygons) for (const ring of poly) {
    for (let i = 1; i < ring.length; i++) assert.ok(Math.abs(ring[i][0] - ring[i - 1][0]) < 180, `${c.id} jumps at ${i}`);
  }
  assert.ok(Math.max(...country('RUS').polygons.flatMap((p) => p[0].map((q) => q[0]))) > 185);
  assert.ok(Math.max(...country('FJI').polygons.flatMap((p) => p[0].map((q) => q[0]))) > 180);
});

test('real data: the pieces of every ring keep its area for centres 0, 100 and −53 (Brazil)', () => {
  for (const id of ['RUS', 'FJI', 'USA', 'NZL', 'KIR']) {
    for (const poly of country(id).polygons) {
      const open = unroll(poly[0], 0);
      const full = area([...open, open[0]]);
      for (const lon0 of [0, 100, -53, 180]) near(total(cutRing(poly[0], lon0)), full, full * 1e-9 + 1e-9, `${id} at ${lon0}`);
    }
  }
});

test('real data: with lon0 = 0 Russia is cut at 180, Canada not at all, and every point is inside the world', () => {
  const rus = country('RUS').polygons.flatMap((p) => cutRing(p[0], 0));
  for (const x of xs(rus)) assert.ok(x >= -180 && x <= 180);
  assert.ok(rus.some((r) => r.every(([x]) => x <= -165))); // Chukotka's far side is back at −180…−170
  const can = country('CAN').polygons.flatMap((p) => cutRing(p[0], 0));
  assert.equal(can.length, country('CAN').polygons.length);
});

test('real data: for any centre, every piece stays inside the world and has no edge running across it (no stray seam lines)', () => {
  for (const lon0 of [0, 138, -53, 170, -170, 100]) {
    for (const c of countries) for (const poly of c.polygons) for (const ring of poly) {
      for (const piece of cutRing(ring, lon0)) {
        for (let i = 0; i < piece.length; i++) {
          assert.ok(piece[i][0] >= -180 - 1e-9 && piece[i][0] <= 180 + 1e-9, `${c.id} at ${lon0}: x ${piece[i][0]}`);
          if (i) assert.ok(Math.abs(piece[i][0] - piece[i - 1][0]) < 180, `${c.id} at ${lon0}: an edge spans ${Math.abs(piece[i][0] - piece[i - 1][0])}°`);
        }
      }
    }
  }
});

test('real data: the Pacific centre (150°E) cuts no country, only the decorative territories', () => {
  const split = [];
  for (const c of countries) for (const poly of c.polygons) for (const ring of poly) if (cutRing(ring, 150).length > 1) split.push(c.id);
  assert.deepEqual(split, []);
});

test('a ring round the pole is closed down the meridians in small steps (so a bent edge of the world is followed, not cut across)', () => {
  const ring = [[-180, -60], [-90, -62], [0, -64], [90, -62], [180, -60], [-180, -60]];
  const [piece] = cutRing(ring, 0);
  const sides = piece.filter(([x]) => Math.abs(x) === 180);
  assert.ok(sides.length >= 2 * 15 - 4, `${sides.length} vertices on the two edges`); // 30° of latitude each side, every 2° at most
  for (let i = 1; i < piece.length; i++) if (Math.abs(piece[i][0]) === 180 && Math.abs(piece[i - 1][0]) === 180 && piece[i][0] === piece[i - 1][0]) assert.ok(Math.abs(piece[i][1] - piece[i - 1][1]) <= 2.0001);
  near(Math.abs(area(piece)), Math.abs(area([...ring.slice(0, -1), [180, -90], [-180, -90], ring[0]])), 1e-6); // the same cap as the plain chords: steps along a meridian add no area
});
