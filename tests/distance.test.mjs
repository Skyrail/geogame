import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { haversineKm, pointInCountry, distanceToBorderKm } from '../js/geo/distance.js';

const data = JSON.parse(readFileSync(new URL('../data/countries.json', import.meta.url)));
const byId = (id) => data.countries.find((c) => c.id === id).polygons;
const near = (a, b, tol, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} vs ${b}`);

test('haversine London–Paris ≈ 344 km', () => {
  near(haversineKm([-0.1276, 51.5072], [2.3522, 48.8566]), 344, 2);
});

const square = [[[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]]];

test('point inside a square → 0', () => {
  assert.equal(distanceToBorderKm([5, 5], square), 0);
});

test('point with a hole is outside the hole', () => {
  const holed = [[[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]]];
  assert.equal(pointInCountry([5, 5], holed), false);
  assert.equal(pointInCountry([2, 2], holed), true);
});

test('point due north of a horizontal edge ≈ latitude difference in km', () => {
  // Edge is the top of the square at lat 10; point 2° north, mid-edge.
  // The great-circle edge bulges slightly poleward of the parallel, so allow a few km.
  near(distanceToBorderKm([5, 12], square), (2 * 2 * Math.PI * 6371) / 360, 6);
});

test('point beyond a segment end uses the endpoint distance', () => {
  const d = distanceToBorderKm([20, 0], square);
  near(d, haversineKm([20, 0], [10, 0]), 0.5);
});

test('real data: Paris → Germany roughly 250–450 km', () => {
  const d = distanceToBorderKm([2.35, 48.86], byId('DEU'));
  assert.ok(d > 250 && d < 450, String(d));
});

test('real data: Rome → VAT under 5 km', () => {
  assert.ok(distanceToBorderKm([12.4964, 41.9028], byId('VAT')) < 5);
});

test('real data: point inside France → 0', () => {
  assert.equal(distanceToBorderKm([2.35, 48.86], byId('FRA')), 0);
});

test('Fiji ±180 split edge is not counted', () => {
  // A point on the antimeridian far south of Fiji's real coast must not be ~0 from the cut edge.
  const d = distanceToBorderKm([180, -25], byId('FJI'));
  assert.ok(d > 300, String(d));
});
