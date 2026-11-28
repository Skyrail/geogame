import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatKm, formatStats } from '../js/ui/game-panel.js';

test('formatKm: rounded, grouped, under 1 km, null guard', () => {
  assert.equal(formatKm(412.4), '412 km out');
  assert.equal(formatKm(12345.6), '12,346 km out');
  assert.equal(formatKm(0.4), 'under 1 km out');
  assert.equal(formatKm(0), 'under 1 km out');
  assert.equal(formatKm(null), 'Not that one');
});

test('formatStats', () => {
  assert.equal(formatStats({ found: 12, missed: 3, total: 198 }), '12 / 198 found · 3 missed');
});
