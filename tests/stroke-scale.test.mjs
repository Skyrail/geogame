import { test } from 'node:test';
import assert from 'node:assert/strict';
import { updateStrokeScale } from '../js/map/render.js';

const rig = () => { const set = []; return { svg: { style: { setProperty: (n, v) => set.push([n, v]) } }, set }; };

test('the first value is applied; a change under 6% is skipped while the view moves, a bigger one applied', () => {
  const { svg, set } = rig();
  updateStrokeScale(svg, 1);
  updateStrokeScale(svg, 1.03);
  assert.deepEqual(set, [['--px', 1]]);
  updateStrokeScale(svg, 1.2);
  assert.deepEqual(set.at(-1), ['--px', 1.2]);
});

test('exact applies any change, once the view has settled; bad values are ignored', () => {
  const { svg, set } = rig();
  updateStrokeScale(svg, 1);
  updateStrokeScale(svg, 1.03, { exact: true });
  assert.deepEqual(set.at(-1), ['--px', 1.03]);
  updateStrokeScale(svg, NaN); updateStrokeScale(svg, 0);
  assert.equal(set.length, 2);
});
