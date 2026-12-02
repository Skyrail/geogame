import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dilate, erode, close, fillHoles, traceLoops, simplifyRing, ringArea } from '../tools/ice.mjs';

const mask = (rows) => ({ data: Uint8Array.from(rows.flatMap((r) => [...r].map((c) => (c === '#' ? 1 : 0)))), w: rows[0].length, h: rows.length });
const show = ({ data, w, h }) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (data[y * w + x] ? '#' : '.')).join(''));

test('dilate grows a set pixel by r each way, and clips at the edges; erode is the opposite', () => {
  assert.deepEqual(show(dilate(mask(['.....', '.....', '..#..', '.....', '.....']), 1)), ['.....', '.###.', '.###.', '.###.', '.....']);
  assert.deepEqual(show(dilate(mask(['#....', '.....']), 1)), ['##...', '##...']);
  assert.deepEqual(show(erode(mask(['.....', '.###.', '.###.', '.###.', '.....']), 1)), ['.....', '.....', '..#..', '.....', '.....']);
  // a shape that runs off the edge is not shaved there
  assert.deepEqual(show(erode(mask(['###', '###', '###']), 1)), ['###', '###', '###']);
});

test('closing joins pieces that are a gap apart, and leaves a lone distant piece alone', () => {
  const closed = close(mask(['#..#.........', '#..#.........']), 2);
  assert.deepEqual(show(closed).map((r) => r.slice(0, 5)), ['####.', '####.']);
  assert.equal(show(closed)[0].slice(6), '.......');
});

test('fillHoles fills what the top row cannot reach, and nothing else', () => {
  const m = mask(['.......', '.#####.', '.#...#.', '.#.#.#.', '.#...#.', '.#####.', '.......']);
  assert.deepEqual(show(fillHoles(m)), ['.......', '.#####.', '.#####.', '.#####.', '.#####.', '.#####.', '.......']);
  const c = mask(['.......', '.####..', '.#..#..', '.#.....', '.####..', '.......']); // a "C": open to the right, so not a hole
  assert.deepEqual(show(fillHoles(c)), show(c));
});

test('traceLoops: a block is one closed ring of its corners; a block with a hole gives two; an area check', () => {
  const block = traceLoops(mask(['....', '.##.', '.##.', '....']));
  assert.equal(block.length, 1);
  assert.deepEqual(block[0][0], block[0].at(-1));
  assert.equal(Math.abs(ringArea(block[0])), 4);
  const donut = traceLoops(mask(['.....', '.###.', '.#.#.', '.###.', '.....']));
  assert.equal(donut.length, 2);
  assert.deepEqual(donut.map((r) => Math.abs(ringArea(r))).sort((a, b) => a - b), [1, 9]);
  const area = (rows) => traceLoops(mask(rows)).reduce((s, r) => s + ringArea(r), 0);
  assert.equal(Math.abs(area(['.....', '.###.', '.#.#.', '.###.', '.....'])), 8); // 9 − 1: the hole's loop runs the other way
});

test('a shape touching the edge of the picture is traced along the edge too', () => {
  const loops = traceLoops(mask(['####', '####']));
  assert.equal(loops.length, 1);
  assert.equal(Math.abs(ringArea(loops[0])), 8);
  assert.ok(loops[0].some(([x, y]) => x === 0 && y === 0) && loops[0].some(([x, y]) => x === 4 && y === 2));
});

test('simplifyRing drops collinear corners and keeps the shape within the tolerance', () => {
  const square = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1], [0, 0]];
  const s = simplifyRing(square, 0.01);
  assert.equal(s.length, 5);
  assert.equal(Math.abs(ringArea(s)), 9);
  const bumpy = [[0, 0], [5, 0.2], [10, 0], [10, 10], [0, 10], [0, 0]];
  assert.equal(simplifyRing(bumpy, 0.5).length, 5); // the 0.2 bump is within tolerance
  assert.ok(simplifyRing(bumpy, 0.05).length > 5);   // …but not within a finer one
});

import { coastPath, simplifyOpen } from '../tools/ice.mjs';
test('coastPath: a shape from edge to edge gives its coast alone, west to east; others give null', () => {
  const m = mask(['......', '..##..', '.####.', '######', '######']); // touches the left, right and bottom edges
  const [loop] = traceLoops(m);
  const coast = coastPath(loop, 6, 5);
  assert.deepEqual(coast[0], [0, 3]);                 // starts on the western edge …
  assert.deepEqual(coast.at(-1), [6, 3]);             // … and ends on the eastern one
  assert.ok(coast.every(([x, y]) => y < 5));          // never along the bottom (the pole)
  assert.ok(coast.slice(1, -1).every(([x]) => x > 0 && x < 6));
  assert.ok(coast.some(([x, y]) => x === 2 && y === 1)); // over the top of the shape
  assert.equal(coastPath(traceLoops(mask(['....', '.##.', '....']))[0], 4, 3), null);
  assert.equal(coastPath(traceLoops(mask(['##..', '##..', '##..']))[0], 4, 3), null); // touches the left and bottom only
});

test('simplifyOpen keeps both ends and drops what is within the tolerance', () => {
  const p = [[0, 0], [1, 0.01], [2, 0], [3, 5], [4, 0]];
  const s = simplifyOpen(p, 0.1);
  assert.deepEqual(s[0], [0, 0]);
  assert.deepEqual(s.at(-1), [4, 0]);
  assert.ok(s.some(([x]) => x === 3) && !s.some(([x]) => x === 1));
});
