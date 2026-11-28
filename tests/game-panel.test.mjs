import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatKm, formatStats, introText } from '../js/ui/game-panel.js';

test('formatKm: rounded, grouped, under 1 km, null guard', () => {
  assert.equal(formatKm(412.4), '412 km out');
  assert.equal(formatKm(12345.6), '12,346 km out');
  assert.equal(formatKm(0.4), 'under 1 km out');
  assert.equal(formatKm(0), 'under 1 km out');
  assert.equal(formatKm(null), 'Not that one');
});

test('formatStats', () => {
  assert.equal(formatStats({ found: 12, missed: 3, total: 198 }), '12 / 198 found · 3 missed');
  assert.equal(formatStats({ found: 87, missed: 4, total: 198 }, 754000), '87 / 198 found · 4 missed · 12:34');
  assert.equal(formatStats({ found: 0, missed: 0, total: 20 }, 0), '0 / 20 found · 0 missed · 0:00');
  assert.equal(formatStats({ found: 180, missed: 18, total: 198 }, 3723000), '180 / 198 found · 18 missed · 1:02:03');
});

test('end panel: percentage rounds down; lists sort by English name', async () => {
  const { percent, sortByName } = await import('../js/ui/end-panel.js');
  assert.equal(percent(197, 198), 99);
  assert.equal(percent(198, 198), 100);
  assert.equal(percent(180, 198), 90);
  assert.equal(percent(0, 0), 0);
  assert.deepEqual(sortByName([{ name: 'Eswatini' }, { name: 'Åland' }, { name: 'burundi' }]).map((x) => x.name), ['Åland', 'burundi', 'Eswatini']);
});

test('introText follows the tries setting', () => {
  assert.equal(introText(3), 'Click each country as its name appears. 3 tries each.');
  assert.equal(introText(1), 'Click each country as its name appears. 1 try each.');
  assert.equal(introText(5), 'Click each country as its name appears. 5 tries each.');
});
