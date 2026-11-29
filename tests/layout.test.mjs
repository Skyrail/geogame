import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverInset, sheetHeight, isNarrow, NARROW_QUERY, SHEET_MARGIN } from '../js/layout.js';
import * as vp from '../js/map/viewport.js';
import { readFileSync } from 'node:fs';
import { near } from './helpers/util.mjs';

test('isNarrow follows the media query', () => {
  const win = (matches) => ({ matchMedia: (q) => { assert.equal(q, NARROW_QUERY); return { matches }; } });
  assert.equal(isNarrow(win(true)), true);
  assert.equal(isNarrow(win(false)), false);
  assert.equal(isNarrow({}), false); // no matchMedia: not narrow
});

test('the narrow query is the one the stylesheet uses', () => {
  const css = readFileSync(new URL('../css/main.css', import.meta.url), 'utf8');
  assert.ok(css.includes(`@media ${NARROW_QUERY}`), NARROW_QUERY);
});

test('coverInset: a bottom sheet covers the bottom, a docked panel the right, the top-centre card nothing', () => {
  assert.deepEqual(coverInset({ narrow: true, side: true, width: 300, height: 220 }), { right: 0, bottom: 220 + SHEET_MARGIN });
  assert.deepEqual(coverInset({ narrow: true, side: false, width: 300, height: 120 }), { right: 0, bottom: 120 + SHEET_MARGIN }); // Find modes are sheets too
  assert.deepEqual(coverInset({ narrow: false, side: true, width: 300, height: 220 }), { right: 300 + SHEET_MARGIN, bottom: 0 });
  assert.deepEqual(coverInset({ narrow: false, side: false, width: 300, height: 100 }), { right: 0, bottom: 0 });
  assert.deepEqual(coverInset({ narrow: true, side: true, width: 0, height: 0 }), { right: 0, bottom: 0 }); // hidden panel
  assert.deepEqual(coverInset({ narrow: false, side: true, width: 0, height: 0 }), { right: 0, bottom: 0 });
});

test('sheetHeight: the tallest visible panel on a narrow screen, else 0', () => {
  const panels = [{ hidden: false, height: 180 }, { hidden: false, height: 300 }, { hidden: true, height: 500 }];
  assert.equal(sheetHeight(panels, true), 300);
  assert.equal(sheetHeight(panels, false), 0);
  assert.equal(sheetHeight([{ hidden: true, height: 100 }], true), 0);
  assert.equal(sheetHeight([], true), 0);
});

// --- fitClear (the camera in the part of the map a panel leaves free) ---
const W = 400, H = 800, box = [-10, -5, 10, 5];

test('fitClear with no inset is fitBox', () => {
  assert.deepEqual(vp.fitClear(box, 1000, 700), vp.fitBox(box, 1000, 700));
  assert.deepEqual(vp.fitClear(box, 1000, 700, {}, { pad: 1.5, maxZoom: 6 }), vp.fitBox(box, 1000, 700, { pad: 1.5, maxZoom: 6 }));
});

test('fitClear with a right inset frames the box in the part left of the panel, as the old fitBeside did', () => {
  const pw = 316;
  const old = (() => { // the old fitBeside, inlined
    const st = vp.fitBox(box, 1280 - pw, 720, { pad: 1.5, maxZoom: 6 });
    return vp.normalise({ ...st, cx: st.cx + (pw / 2) * vp.unitsPerPx(st, 1280, 720) }, 1280, 720);
  })();
  const now = vp.fitClear(box, 1280, 720, { right: pw }, { pad: 1.5, maxZoom: 6 });
  near(now.zoom, old.zoom);
  near(now.cx, old.cx);
  near(now.cy, old.cy);
});

test('fitClear with a bottom inset puts the box in the free part above the sheet', () => {
  const bottom = 300, small = [20, 0, 26, 4];
  const st = vp.fitClear(small, W, H, { bottom }, { pad: 1.5, maxZoom: 6 });
  const [, py] = vp.mapToClient(st, W, H, 23, 2); // the box centre on screen
  assert.ok(py < H - bottom, `centre at ${py}, the free part ends at ${H - bottom}`);
  near(py, (H - bottom) / 2, 1.5); // in the middle of the free part
  const [, py0] = vp.mapToClient(vp.fitBox(small, W, H, { pad: 1.5, maxZoom: 6 }), W, H, 23, 2);
  near(py0, H / 2, 1.5); // without the inset it is mid-screen
});

test('fitClear: the whole box fits in the free part (right and bottom together)', () => {
  const b = [10, 0, 30, 10], inset = { right: 120, bottom: 260 };
  const st = vp.fitClear(b, W, H, inset, { pad: 0.1, maxZoom: 40 });
  const [x0, y0] = vp.mapToClient(st, W, H, b[0], b[1]);
  const [x1, y1] = vp.mapToClient(st, W, H, b[2], b[3]);
  assert.ok(Math.min(x0, x1) >= -0.5 && Math.max(x0, x1) <= W - inset.right + 0.5, `x ${x0}..${x1}`);
  assert.ok(Math.min(y0, y1) >= -0.5 && Math.max(y0, y1) <= H - inset.bottom + 0.5, `y ${y0}..${y1}`);
});

test('fitClear copes with insets bigger than the screen', () => {
  const st = vp.fitClear(box, W, H, { right: 5000, bottom: 5000 });
  assert.ok(Number.isFinite(st.zoom) && Number.isFinite(st.cx) && Number.isFinite(st.cy));
});

// --- M20: left and top insets, and what a dock covers ---
import { dockCover, BUTTONS_RIGHT, CHIPS_TOP, isShort } from '../js/layout.js';

test('fitClear: the whole box fits in the free part with left and top insets too', () => {
  const b = [10, 0, 30, 10], inset = { left: 100, top: 80, right: 40, bottom: 200 };
  const st = vp.fitClear(b, W, H, inset, { pad: 0.1, maxZoom: 40 });
  const [x0, y0] = vp.mapToClient(st, W, H, b[0], b[1]);
  const [x1, y1] = vp.mapToClient(st, W, H, b[2], b[3]);
  assert.ok(Math.min(x0, x1) >= inset.left - 0.5 && Math.max(x0, x1) <= W - inset.right + 0.5, `x ${x0}..${x1}`);
  assert.ok(Math.min(y0, y1) >= inset.top - 0.5 && Math.max(y0, y1) <= H - inset.bottom + 0.5, `y ${y0}..${y1}`);
});

test('fitClear with a left inset is the mirror of a right one', () => {
  const a = vp.fitClear(box, 1000, 700, { right: 300 }, { pad: 1, maxZoom: 6 });
  const b = vp.fitClear(box, 1000, 700, { left: 300 }, { pad: 1, maxZoom: 6 });
  near(a.zoom, b.zoom);
  near(a.cx - 0, -(b.cx - 0), 1e-9);
});

test('dockCover: a dock covers the bottom (a column at the left on a short screen); the map buttons and the chip row always count', () => {
  assert.deepEqual(dockCover({ short: false, width: 760, height: 250 }), { right: BUTTONS_RIGHT, top: CHIPS_TOP, bottom: 266, left: 0 });
  assert.deepEqual(dockCover({ short: true, width: 340, height: 300 }), { right: BUTTONS_RIGHT, top: CHIPS_TOP, bottom: 0, left: 356 });
  assert.deepEqual(dockCover({ short: false, width: 0, height: 0 }), { right: BUTTONS_RIGHT, top: CHIPS_TOP, bottom: 0, left: 0 });
  assert.equal(isShort({ matchMedia: () => ({ matches: true }) }), true);
  assert.equal(isShort({}), false);
});
