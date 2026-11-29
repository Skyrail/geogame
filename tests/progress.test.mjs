import { test } from 'node:test';
import assert from 'node:assert/strict';
import { progressSegments, progressLabel, SEGMENT_LIMIT } from '../js/progress.js';

const R = (...o) => o.map((outcome) => ({ outcome }));

test('up to 50 questions: one segment each, coloured by result, with the current one marked', () => {
  assert.deepEqual(progressSegments({ total: 5, results: [] }), { kind: 'segments', items: ['current', 'todo', 'todo', 'todo', 'todo'] });
  assert.deepEqual(progressSegments({ total: 5, results: R('found', 'missed', 'found') }), { kind: 'segments', items: ['ok', 'bad', 'ok', 'current', 'todo'] });
});

test('a finished round has no current segment', () => {
  assert.deepEqual(progressSegments({ total: 3, results: R('found', 'missed', 'found'), asking: false }).items, ['ok', 'bad', 'ok']);
  assert.deepEqual(progressSegments({ total: 3, results: R('found'), asking: false }).items, ['ok', 'todo', 'todo']); // ended early
});

test('exactly 50 still gets segments; 51 and more a split bar', () => {
  assert.equal(progressSegments({ total: SEGMENT_LIMIT, results: [] }).items.length, 50);
  const bar = progressSegments({ total: 198, results: R('found', 'found', 'missed') });
  assert.deepEqual(bar, { kind: 'bar', ok: 2, bad: 1, rest: 195 });
  assert.deepEqual(progressSegments({ total: 51, results: [] }), { kind: 'bar', ok: 0, bad: 0, rest: 51 });
});

test('odd input is safe', () => {
  assert.deepEqual(progressSegments({ total: 0, results: [] }), { kind: 'segments', items: [] });
  assert.equal(progressSegments({ total: 2, results: R('found', 'found', 'found') }).items.length, 2);
});

test('progressLabel counts the question being asked', () => {
  assert.equal(progressLabel({ total: 10, results: R('found', 'missed', 'found', 'found') }), '5 of 10');
  assert.equal(progressLabel({ total: 10, results: [] }), '1 of 10');
  assert.equal(progressLabel({ total: 3, results: R('found', 'found', 'found'), asking: false }), '3 of 3');
});
