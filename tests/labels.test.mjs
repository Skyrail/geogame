import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutLabels, LABEL_PX, CHAR_PX } from '../js/map/labels.js';
import { labelAnchors } from '../js/map/render.js';

const item = (id, x, y, size, chars = 6) => ({ id, x, y, size, chars });

test('layoutLabels: far-apart labels all show', () => {
  const shown = layoutLabels([item('A', 0, 0, 5), item('B', 1000, 0, 4), item('C', 0, 1000, 3)], 1);
  assert.deepEqual([...shown].sort(), ['A', 'B', 'C']);
});

test('layoutLabels: on overlap the bigger country wins, whatever the input order', () => {
  const a = item('SMALL', 5, 0, 1), b = item('BIG', 0, 0, 9);
  assert.deepEqual([...layoutLabels([a, b], 1)], ['BIG']);
  assert.deepEqual([...layoutLabels([b, a], 1)], ['BIG']);
});

test('layoutLabels: zooming in (fewer map units per pixel) frees space, so both show', () => {
  const items = [item('BIG', 0, 0, 9), item('SMALL', 30, 0, 1)];
  assert.deepEqual([...layoutLabels(items, 1)], ['BIG']);          // 30 units = 30 px apart: overlap
  assert.deepEqual([...layoutLabels(items, 0.1)].sort(), ['BIG', 'SMALL']); // 300 px apart
});

test('layoutLabels: longer names need more room', () => {
  const gap = (6 * CHAR_PX) / 2 * 2 + 6 + 2; // just past two short labels
  assert.equal(layoutLabels([item('A', 0, 0, 2), item('B', gap, 0, 1)], 1).size, 2);
  assert.equal(layoutLabels([item('A', 0, 0, 2, 30), item('B', gap, 0, 1)], 1).size, 1);
});

test('layoutLabels: labels stacked closer than a line of text collide', () => {
  assert.equal(layoutLabels([item('A', 0, 0, 2), item('B', 0, LABEL_PX / 2, 1)], 1).size, 1);
});

test('layoutLabels: a bad scale shows nothing', () => {
  for (const upp of [0, -1, NaN, Infinity]) assert.equal(layoutLabels([item('A', 0, 0, 1)], upp).size, 0);
});

test('labelAnchors: one anchor per country, at the largest ring, sized by it', () => {
  const sq = (x, y, w) => [[[x, y], [x + w, y], [x + w, y + w], [x, y + w], [x, y]]];
  const countries = [
    { id: 'ONE', polygons: [sq(0, 0, 10)] },
    { id: 'TWO', polygons: [sq(0, 0, 2), sq(40, 40, 8)] }, // the 8-wide ring is the largest
  ];
  const flat = { project: ([x, y]) => [x / 100, -y / 100] }; // → ×100, y-down units equal to the input
  const [one, two] = labelAnchors(countries, flat);
  assert.equal(one.id, 'ONE'); assert.equal(one.size, 10);
  assert.ok(Math.abs(one.x - 5) < 0.01 && Math.abs(one.y - 5) < 0.01);
  assert.equal(two.size, 8);
  assert.ok(two.x > 40 && two.x < 48);
});

// Rule: a label never sits outside its own country (Vietnam's centroid used to land in Laos).
test('every country\'s label anchor lies inside its largest ring', async () => {
  const { readFileSync } = await import('node:fs');
  const ee = (await import('../js/map/projections/equal-earth.js')).default;
  const { countries } = JSON.parse(readFileSync(new URL('../data/countries.json', import.meta.url)));
  const inside = ([x, y], ring) => {
    let on = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on;
    }
    return on;
  };
  const bad = [];
  for (const a of labelAnchors(countries, ee)) {
    const c = countries.find((k) => k.id === a.id);
    let best = null, bestArea = -1;
    for (const poly of c.polygons) {
      const ring = poly[0].map((p) => { const [x, y] = ee.project(p); return [x * 100, -y * 100]; });
      const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
      const area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
      if (area > bestArea) { best = ring; bestArea = area; }
    }
    if (!inside([a.x, a.y], best)) bad.push(a.id);
  }
  assert.deepEqual(bad, []);
});
