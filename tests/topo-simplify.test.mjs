import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simplifyShared, dp } from '../tools/topo-simplify.mjs';

const keys = (pts) => pts.map(([x, y]) => `${x},${y}`);
const closed = (ring) => ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1];

// A wiggly border from (10, 0) down to (10, 10) with 0.01-wide zigzags, shared by a square on the left (A) and one on the right (B).
const border = Array.from({ length: 21 }, (_, i) => [10 + (i % 2 ? 0.01 : 0), i * 0.5]);
const A = [[0, 0], ...border, [0, 10], [0, 0]];
const Bring = [[10, 0], [20, 0], [20, 10], ...[...border].reverse()]; Bring.push(Bring[0]);

test('two countries sharing a wiggly border get exactly the same thinned border', () => {
  const [[[a]], [[b]]] = simplifyShared([[[A]], [[Bring]]], 0.05);
  assert.ok(closed(a) && closed(b));
  const onBorder = (r) => keys(r).filter((k) => k.startsWith('10,') || k.startsWith('10.01,'));
  assert.deepEqual(new Set(onBorder(a)), new Set(onBorder(b)));
  assert.ok(onBorder(a).length < 10, 'the border was thinned'); // 21 points before
  assert.ok(a.length < A.length && b.length < Bring.length);
});

test('a country inside another (an enclave): the hole and the enclave are thinned alike', () => {
  const ring = Array.from({ length: 41 }, (_, i) => { const t = (i / 40) * 2 * Math.PI; return [5 + 2 * Math.cos(t) + (i % 2) * 0.004, 5 + 2 * Math.sin(t)]; });
  ring[40] = ring[0];
  const outer = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]];
  const hole = [...ring].reverse();
  const [[[o, h]], [[e]]] = simplifyShared([[[outer, hole]], [[ring]]], 0.05);
  assert.deepEqual(new Set(keys(h)), new Set(keys(e)));
  assert.ok(e.length < ring.length);
  assert.deepEqual(o, outer);
});

test('a ring that would collapse stays as it was; a lone ring is thinned like plain Douglas–Peucker', () => {
  const tiny = [[0, 0], [0.001, 0], [0, 0.001], [0, 0]];
  const [[[t]]] = simplifyShared([[[tiny]]], 1);
  assert.deepEqual(t, tiny);
  const lone = Array.from({ length: 31 }, (_, i) => [i, (i % 2) * 0.001]); lone.push([30, 5], [0, 5], [0, 0]);
  const [[[l]]] = simplifyShared([[[lone]]], 0.01);
  assert.ok(closed(l) && l.length >= 4 && l.length < lone.length);
  assert.deepEqual(l.slice(0, 3), dp(lone.slice(0, -1), 0.01).slice(0, 3));
});

test('the result does not depend on which way round the rings are drawn or which country comes first', () => {
  const rev = (r) => [...r].reverse();
  const norm = (r) => new Set(keys(r));
  const [[[a1]], [[b1]]] = simplifyShared([[[A]], [[Bring]]], 0.05);
  const [[[b2]], [[a2]]] = simplifyShared([[[rev(Bring)]], [[rev(A)]]], 0.05);
  assert.deepEqual(norm(a1), norm(a2));
  assert.deepEqual(norm(b1), norm(b2));
});
