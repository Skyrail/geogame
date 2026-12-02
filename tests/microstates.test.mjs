import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ee from '../js/map/projections/winkel-tripel.js';
import { selectMicrostates, countryBox, MICRO_MAX } from '../js/map/render.js';
import { countries } from './helpers/data.mjs';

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
  const W = 514.16; // Winkel Tripel's world width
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

// setCountryTarget with a stand-in for the SVG: elements are { dataset, attrs, parentNode }.
test('setCountryTarget marks one country in every world copy, and null clears it', async () => {
  const { setCountryTarget } = await import('../js/map/render.js');
  const moved = [];
  const parent = { append: (el) => moved.push(el.dataset.id) };
  const mk = (id) => ({
    dataset: { id }, attrs: new Set(), parentNode: parent,
    setAttribute(name) { this.attrs.add(name); }, removeAttribute(name) { this.attrs.delete(name); },
  });
  const els = ['AAA', 'BBB', 'AAA', 'CCC'].map(mk); // AAA appears twice: two world copies
  const svg = { querySelectorAll: (sel) => (sel === '[data-target]' ? els.filter((e) => e.attrs.has('data-target')) : els) };
  setCountryTarget(svg, 'AAA');
  assert.deepEqual(els.map((e) => e.attrs.has('data-target')), [true, false, true, false]);
  assert.deepEqual(moved, ['AAA', 'AAA']);
  setCountryTarget(svg, 'BBB'); // moves on: the old one is cleared
  assert.deepEqual(els.map((e) => e.attrs.has('data-target')), [false, true, false, false]);
  setCountryTarget(svg, null);
  assert.ok(els.every((e) => !e.attrs.has('data-target')));
});

test('isTypingTarget: text boxes yes, the map and buttons no', async () => {
  const { isTypingTarget } = await import('../js/map/input-mouse.js');
  const el = (tag, extra = {}) => ({ closest: (sel) => (sel.split(',').map((x) => x.trim()).includes(tag) ? {} : null), getAttribute: () => null, ...extra });
  assert.equal(isTypingTarget(el('input')), true);
  assert.equal(isTypingTarget(el('textarea')), true);
  assert.equal(isTypingTarget(el('select')), true);
  assert.equal(isTypingTarget({ isContentEditable: true }), true);
  assert.equal(isTypingTarget(el('button')), false);
  assert.equal(isTypingTarget(null), false);
  assert.equal(isTypingTarget({}), false);
});

// setCapitalMarker with stand-ins: three world copies, each with a .capital-markers group.
test('setCapitalMarker puts a dot in every world copy, recolours it, and null clears it', async () => {
  const { setCapitalMarker, updateCapitalMarkers, CAPITAL_DOT_PX } = await import('../js/map/render.js');
  globalThis.document = { createElementNS: () => ({ attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); } }) };
  const group = () => ({ children: [], replaceChildren(...n) { this.children = [...n]; }, append(n) { this.children.push(n); } });
  const groups = [group(), group(), group()];
  const svg = { querySelectorAll: (sel) => (sel === '.capital-markers' ? groups : groups.flatMap((g) => g.children)) };
  const project = ([lon, lat]) => [lon / 10, lat / 10]; // x ×100, y flipped, as the map does
  setCapitalMarker(svg, [10, 20], 'correct', project);
  assert.deepEqual(groups.map((g) => g.children.length), [1, 1, 1]);
  const dot = groups[0].children[0];
  assert.equal(dot.attrs.class, 'capital-dot');
  assert.equal(dot.attrs.cx, '100');
  assert.equal(dot.attrs.cy, '-200');
  assert.equal(dot.attrs['data-state'], 'correct');
  setCapitalMarker(svg, [10, 20], 'missed', project); // replaces, never piles up
  assert.deepEqual(groups.map((g) => g.children.length), [1, 1, 1]);
  assert.equal(groups[2].children[0].attrs['data-state'], 'missed');
  updateCapitalMarkers(svg, 0.5); // constant on-screen size
  assert.ok(groups.every((g) => g.children[0].attrs.r === String(CAPITAL_DOT_PX * 0.5)));
  setCapitalMarker(svg, null);
  assert.deepEqual(groups.map((g) => g.children.length), [0, 0, 0]);
  delete globalThis.document;
});

test('the capital dot is never a click target, and sits under the labels', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../css/main.css', import.meta.url), 'utf8');
  assert.match(css, /\.capital-dot \{[^}]*pointer-events: none/);
  const theme = readFileSync(new URL('../css/theme.css', import.meta.url), 'utf8');
  assert.match(theme, /--capital-correct:/);
  assert.match(theme, /--capital-missed:/);
});

test('microRadiusPx: a bigger ring for a coarse pointer, the old one otherwise', async () => {
  const { microRadiusPx, MICRO_RADIUS_PX, MICRO_RADIUS_TOUCH_PX } = await import('../js/map/render.js');
  assert.equal(microRadiusPx(false), MICRO_RADIUS_PX);
  assert.equal(microRadiusPx(undefined), MICRO_RADIUS_PX);
  assert.equal(microRadiusPx(true), MICRO_RADIUS_TOUCH_PX);
  assert.equal(MICRO_RADIUS_PX, 10); // desktop unchanged
  assert.ok(MICRO_RADIUS_TOUCH_PX > MICRO_RADIUS_PX && MICRO_RADIUS_TOUCH_PX * 2 >= 32);
});

// M19 (1:10m): the list is pinned so a data change shows up. Vanuatu left it: its largest island is bigger at 1:10m (rule unchanged).
test('the microstate list on the 1:10m data', () => {
  assert.deepEqual([...ids].sort(), 'AND ATG BHR BHS BRB BRN COM CPV DMA FSM GRD KIR KNA LCA LIE LUX MCO MDV MHL MLT MUS NRU PLW SGP SMR STP SYC TON TTO TUV VAT VCT WSM'.split(' '));
});

// --- M22: many capital dots (Explore), with stand-ins for the SVG and the DOM
test('setCapitalMarkers draws a plain dot per capital in every world copy, keeps the single dot apart, and null clears', async () => {
  const { setCapitalMarkers, setCapitalMarker, updateCapitalMarkers, snapshotBoard } = await import('../js/map/render.js');
  const mkEl = () => ({ attrs: {}, kids: [], setAttribute(k, v) { this.attrs[k] = String(v); }, append(...n) { this.kids.push(...n); }, replaceChildren(...n) { this.kids = [...n]; } });
  globalThis.document ??= {};
  const realCreate = globalThis.document.createElementNS;
  globalThis.document.createElementNS = () => mkEl();
  try {
    const all = [mkEl(), mkEl(), mkEl()];          // three world copies
    const single = [mkEl(), mkEl(), mkEl()];
    const svg = { querySelector: () => null, querySelectorAll: (sel) => (sel === '.capital-all' ? all : sel === '.capital-markers' ? single : sel === '.capital-dot' ? [...all, ...single].flatMap((g) => g.kids) : []) };
    const project = ([lon, lat]) => [lon / 100, lat / 100];
    setCapitalMarkers(svg, [{ id: 'FRA', lonLat: [2, 48] }, { id: 'DEU', lonLat: [13, 52] }, { id: 'XXX', lonLat: null }], project);
    for (const g of all) {
      assert.equal(g.kids.length, 2);
      assert.equal(g.kids[0].attrs['data-state'], 'plain');
      assert.equal(g.kids[0].attrs['data-id'], 'FRA');
      assert.equal(g.kids[0].attrs.class, 'capital-dot');
    }
    setCapitalMarker(svg, [2, 48], 'correct', project); // the single dot never clears the many
    assert.equal(all[0].kids.length, 2);
    assert.equal(single[0].kids.length, 1);
    updateCapitalMarkers(svg, 2); // constant on-screen size: every dot's radius follows
    assert.ok([...all, ...single].every((g) => g.kids.every((d) => d.attrs.r === '10')));
    assert.equal(snapshotBoard(svg).capitals.length, 3); // kept for a projection change
    setCapitalMarkers(svg, null, project);
    assert.ok(all.every((g) => g.kids.length === 0));
    assert.equal(single[0].kids.length, 1);
  } finally {
    globalThis.document.createElementNS = realCreate;
  }
});
