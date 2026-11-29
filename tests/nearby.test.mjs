import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countryDistanceKm, nearestCountries } from '../js/geo/nearby.js';
import { countries } from './helpers/data.mjs';

const c = (id) => countries.find((x) => x.id === id);

test('neighbours are 0 km apart', () => {
  assert.equal(countryDistanceKm(c('FRA'), c('ESP')), 0);
  assert.equal(countryDistanceKm(c('MLI'), c('NER')), 0);
  assert.equal(countryDistanceKm(c('ZAF'), c('LSO')), 0); // Lesotho sits inside South Africa
});

test('a country is 0 km from itself, and distance is symmetric', () => {
  assert.equal(countryDistanceKm(c('FRA'), c('FRA')), 0);
  const ab = countryDistanceKm(c('GBR'), c('ISL')), ba = countryDistanceKm(c('ISL'), c('GBR'));
  assert.ok(Math.abs(ab - ba) < 1e-6);
});

test('UK–France is small but not zero', () => {
  const d = countryDistanceKm(c('GBR'), c('FRA'));
  assert.ok(d > 5 && d < 100, `${d}`);
});

test('works across the antimeridian: Fiji–Tonga', () => {
  const d = countryDistanceKm(c('FJI'), c('TON'));
  assert.ok(d > 300 && d < 1000, `${d}`);
});

test('far apart countries are far apart', () => {
  const d = countryDistanceKm(c('NZL'), c('PRT'));
  assert.ok(d > 14000, `${d}`); // 1:10m: New Zealand's far southern islands (Antipodes) count
});

test('nearestCountries(Mali, all, 6): nearest first, deterministic, no self', () => {
  const six = nearestCountries(c('MLI'), countries, 6);
  assert.equal(six.length, 6);
  assert.ok(!six.some((x) => x.id === 'MLI'));
  const neighbours = ['DZA', 'NER', 'BFA', 'CIV', 'GIN', 'SEN', 'MRT'];
  assert.ok(six.every((x) => neighbours.includes(x.id)), six.map((x) => x.id).join());
  assert.deepEqual(nearestCountries(c('MLI'), countries, 6).map((x) => x.id), six.map((x) => x.id));
  const dists = six.map((x) => countryDistanceKm(c('MLI'), x));
  assert.deepEqual(dists, [...dists].sort((a, b) => a - b));
});

test('a small pool returns what it has', () => {
  const pool = ['FRA', 'ESP', 'PRT'].map(c);
  assert.equal(nearestCountries(c('FRA'), pool, 6).length, 2);
});

test('Russia against all 198 is quick', () => {
  const t0 = performance.now();
  const near = nearestCountries(c('RUS'), countries, 6);
  const t1 = performance.now();
  for (const x of countries) countryDistanceKm(c('RUS'), x);
  const t2 = performance.now();
  console.log(`# Russia: nearestCountries ${(t1 - t0).toFixed(1)} ms, all 198 exact ${(t2 - t1).toFixed(1)} ms`, near.map((x) => x.id).join());
  assert.ok(t1 - t0 < 400, // ~90 ms alone on 1:10m data; the margin is for a busy machine (the suite runs files in parallel)
     `nearestCountries took ${t1 - t0} ms`);
});
