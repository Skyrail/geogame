import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ee from '../js/map/projections/equal-earth.js';
import { selectMicrostates, countryBox, MICRO_MAX } from '../js/map/render.js';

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

test('countryBox uses the largest ring: Russia and Fiji are not world-wide', () => {
  const W = 544.14;
  for (const id of ['RUS', 'FJI', 'KIR']) {
    const [x0, , x1] = countryBox(countries.find((c) => c.id === id), ee);
    assert.ok(x1 - x0 < W / 2, `${id} box is ${(x1 - x0).toFixed(0)} wide`);
  }
  const [x0, y0, x1, y1] = countryBox(countries.find((c) => c.id === 'TUV'), ee);
  assert.ok(x1 - x0 < 2 && y1 - y0 < 2);
});

// setOutsideRegion with a stand-in for the SVG: elements are { dataset, attrs }.
test('setOutsideRegion marks everything outside the set, and null clears it', async () => {
  const { setOutsideRegion } = await import('../js/map/render.js');
  const mk = (id) => ({
    dataset: { id }, attrs: new Set(),
    setAttribute(name) { this.attrs.add(name); }, removeAttribute(name) { this.attrs.delete(name); },
  });
  const els = ['AAA', 'BBB', 'AAA', 'CCC'].map(mk); // AAA appears twice: two world copies
  const svg = { querySelectorAll: () => els };
  setOutsideRegion(svg, new Set(['AAA']));
  assert.deepEqual(els.map((e) => e.attrs.has('data-outside')), [false, true, false, true]);
  setOutsideRegion(svg, new Set(['BBB', 'AAA']));
  assert.deepEqual(els.map((e) => e.attrs.has('data-outside')), [false, false, false, true]);
  setOutsideRegion(svg, null);
  assert.ok(els.every((e) => !e.attrs.has('data-outside')));
});
