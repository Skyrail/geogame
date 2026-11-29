import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TAP_SLOP, isTap, nextIndex, resolveDrop } from '../js/ui/flag-tray.js';

test('a press that moves under 4 px is a tap, 4 px or more is a drag', () => {
  assert.equal(TAP_SLOP, 4);
  assert.equal(isTap({ x: 10, y: 10 }, { x: 10, y: 10 }), true);
  assert.equal(isTap({ x: 10, y: 10 }, { x: 12, y: 12 }), true);   // 2.8 px
  assert.equal(isTap({ x: 10, y: 10 }, { x: 13, y: 13 }), false);  // 4.2 px
  assert.equal(isTap({ x: 0, y: 0 }, { x: 4, y: 0 }), false);
});

test('keyboard: arrows move round the tray, Home and End jump, other keys do nothing', () => {
  assert.equal(nextIndex(0, 'ArrowRight', 8), 1);
  assert.equal(nextIndex(7, 'ArrowRight', 8), 0);
  assert.equal(nextIndex(0, 'ArrowLeft', 8), 7);
  assert.equal(nextIndex(3, 'ArrowDown', 8), 4);
  assert.equal(nextIndex(3, 'ArrowUp', 8), 2);
  assert.equal(nextIndex(3, 'Home', 8), 0);
  assert.equal(nextIndex(3, 'End', 8), 7);
  assert.equal(nextIndex(3, 'a', 8), null);
  assert.equal(nextIndex(0, 'ArrowRight', 0), null);
});

test('drop resolution: only a clickable, unfinished country under the pointer is an answer', () => {
  const done = new Set(['ITA']);
  const base = { onMap: true, outside: new Set(['FRA', 'ITA', 'DEU']), isDone: (id) => done.has(id) };
  assert.deepEqual(resolveDrop({ ...base, id: 'FRA' }), { kind: 'answer', id: 'FRA' });
  assert.deepEqual(resolveDrop({ ...base, id: null }), { kind: 'free' });      // the ocean
  assert.deepEqual(resolveDrop({ ...base, id: 'ITA' }), { kind: 'free' });     // already coloured
  assert.deepEqual(resolveDrop({ ...base, id: 'JPN' }), { kind: 'free' });     // outside the region
  assert.deepEqual(resolveDrop({ ...base, id: 'FRA', onMap: false }), { kind: 'free' }); // dropped off the map
  assert.deepEqual(resolveDrop({ onMap: true, id: 'JPN' }), { kind: 'answer', id: 'JPN' }); // World: no region, nothing done
});
