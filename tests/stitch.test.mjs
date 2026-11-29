import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stitchPolygons, countCuts, signedArea } from '../tools/stitch.mjs';
import { distanceToBorderKm, pointInCountry } from '../js/geo/distance.js';
import { countryDistanceKm, nearestCountries } from '../js/geo/nearby.js';
import { countries, country } from './helpers/data.mjs';
import { near } from './helpers/util.mjs';

const poly = (...pts) => [[...pts, pts[0]]];

test('two pieces meeting along the cut become one ring, and the smaller moves', () => {
  const east = poly([170, 0], [180, 0], [180, 10], [170, 10]);          // 100 deg² (10 × 10)
  const west = poly([-180, 0], [-175, 0], [-175, 10], [-180, 10]);      // 50 deg²
  const out = stitchPolygons([east, west]);
  assert.equal(out.length, 1);
  const xs = out[0][0].map((p) => p[0]);
  assert.equal(Math.min(...xs), 170);
  assert.equal(Math.max(...xs), 185);
  near(Math.abs(signedArea(out[0][0])), 150, 1e-9);
  assert.equal(countCuts(out), 0);
});

test('the order of the pieces does not matter', () => {
  const east = poly([170, 0], [180, 0], [180, 10], [170, 10]);
  const west = poly([-180, 0], [-175, 0], [-175, 10], [-180, 10]);
  const a = stitchPolygons([east, west]), b = stitchPolygons([west, east]);
  near(Math.abs(signedArea(b[0][0])), 150, 1e-9);
  assert.equal(Math.max(...b[0][0].map((p) => p[0])), 185);
  assert.equal(a.length, b.length);
});

test('pieces that do not meet, and a ring with nothing on the cut, are left alone', () => {
  const east = poly([170, 0], [180, 0], [180, 10], [170, 10]);
  const far = poly([-180, 40], [-175, 40], [-175, 50], [-180, 50]);
  const inland = poly([0, 0], [5, 0], [5, 5], [0, 5]);
  const out = stitchPolygons([east, far, inland]);
  assert.equal(out.length, 3);
});

test('a snap tolerance: vertices a hair off ±180 still count (−179.99995)', () => {
  const east = poly([170, 0], [180, 0], [180, 10], [170, 10]);
  const west = poly([-179.99995, 0.001], [-175, 0], [-175, 10], [-179.99995, 9.999]);
  assert.equal(stitchPolygons([east, west]).length, 1);
});

test('a piece with two cuts (a bay crossing twice) joins with both partners', () => {
  const mid = [[[170, 0], [180, 0], [180, 4], [175, 5], [180, 6], [180, 10], [170, 10], [170, 0]]];
  const w1 = poly([-180, 0], [-176, 0], [-176, 4], [-180, 4]);
  const w2 = poly([-180, 6], [-176, 6], [-176, 10], [-180, 10]);
  const out = stitchPolygons([mid, w1, w2]);
  assert.equal(out.length, 1);
  assert.equal(countCuts(out), 0);
  near(Math.abs(signedArea(out[0][0])), 100 - 5 + 16 + 16 - 0, 1e-6); // the notch (180,4)-(175,5)-(180,6) is a triangle of 5 deg²
});

test('real data: no edge lies along ±180°, and no ring is cut by it', () => {
  for (const c of countries) for (const p of c.polygons) for (const ring of p) {
    for (let i = 1; i < ring.length; i++) {
      assert.ok(!(Math.abs(ring[i][0]) === 180 && ring[i][0] === ring[i - 1][0]), `${c.id} has a split edge at ${ring[i][1]}`);
    }
  }
  assert.equal(countries.reduce((n, c) => n + countCuts(c.polygons), 0), 0);
});

test('real data: points across 180° are in Russia and in Fiji', () => {
  const rus = country('RUS').polygons, fji = country('FJI').polygons;
  assert.ok(pointInCountry([178, 66], rus), 'Chukotka, east of 180');
  assert.ok(pointInCountry([-175, 66.5], rus), 'Chukotka, west of 180 (185 in the data)');
  assert.ok(pointInCountry([-178, 71.2], rus), 'Wrangel Island');
  assert.ok(!pointInCountry([-165, 64.5], rus), 'Nome is Alaska');
  assert.ok(pointInCountry([-165, 64.5], country('USA').polygons));
  assert.ok(pointInCountry([179.4, -16.8], fji), 'Fiji, east of 180');
  assert.ok(pointInCountry([-179.95, -16.9], fji), 'Fiji, west of 180');
  assert.ok(!pointInCountry([180, -25], fji));
});

test('real data: distances across 180° (1:10m values; the islands now count, so Fiji and Kiribati are closer than on 1:50m)', () => {
  const by = (id) => country(id);
  const pairs = { RUSUSA: 44, FJIKIR: 1091, FJITON: 317, FJIWSM: 761, KIRNZL: 447, RUSJPN: 18, RUSCAN: 1246, USAJPN: 2193, FJIVUT: 514, KIRMHL: 340, NZLTUV: 839, RUSKAZ: 0 };
  for (const [k, km] of Object.entries(pairs)) {
    const d = countryDistanceKm(by(k.slice(0, 3)), by(k.slice(3)));
    assert.ok(Math.abs(d - km) <= Math.max(2, km * 0.01), `${k}: ${d} vs ${km}`);
  }
  assert.ok(distanceToBorderKm([-175, 66.5], by('RUS').polygons) === 0);
  assert.ok(distanceToBorderKm([177.5, 64.7], by('RUS').polygons) <= 10); // Anadyr, on the coast
  assert.ok(Math.abs(distanceToBorderKm([-172, 65], by('RUS').polygons) - 7) <= 10); // the Bering Strait, close to Chukotka
  assert.ok(distanceToBorderKm([-179, 51.5], by('USA').polygons) <= 20); // the Aleutians, west of 180
  assert.ok(Math.abs(distanceToBorderKm([-170, 0], by('FJI').polygons) - 1986) <= 40);
});

test('real data: nearest countries across 180° (Russia ↔ USA, Fiji ↔ its neighbours)', () => {
  const near5 = (id) => nearestCountries(country(id), countries, 5).map((c) => c.id);
  assert.deepEqual(near5('USA'), ['CAN', 'MEX', 'RUS', 'BHS', 'CUB']); // Russia is third: its Chukotka is across the Bering Strait
  assert.deepEqual(near5('FJI'), ['TON', 'TUV', 'VUT', 'WSM', 'SLB']);
});
