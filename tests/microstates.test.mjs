import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ee from '../js/map/projections/equal-earth.js';
import { selectMicrostates, MICRO_MAX } from '../js/map/render.js';

const { countries } = JSON.parse(readFileSync(new URL('../data/countries.json', import.meta.url)));
const picked = selectMicrostates(countries, ee, MICRO_MAX);
const ids = new Set(picked.map((m) => m.id));

test('VAT, MCO, SMR, NRU and TUV are selected', () => {
  for (const id of ['VAT', 'MCO', 'SMR', 'NRU', 'TUV']) assert.ok(ids.has(id), id);
});

test('FRA, RUS and BRA are not selected', () => {
  for (const id of ['FRA', 'RUS', 'BRA']) assert.ok(!ids.has(id), id);
});

test('count is in a sane range (10–50)', () => {
  assert.ok(picked.length >= 10 && picked.length <= 50, String(picked.length));
});

test('each entry has a finite centre and a size under the limit', () => {
  for (const m of picked) {
    assert.ok(Number.isFinite(m.cx) && Number.isFinite(m.cy), m.id);
    assert.ok(m.size < MICRO_MAX, m.id);
  }
});

test('circle centre sits inside the island ring bounding box (Vatican near Rome)', () => {
  const vat = picked.find((m) => m.id === 'VAT');
  const [x, y] = ee.project([12.45, 41.9]);
  assert.ok(Math.hypot(vat.cx - x * 100, vat.cy + y * 100) < 0.5);
});
