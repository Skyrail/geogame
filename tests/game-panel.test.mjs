import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatKm, formatStats, introText, regionChoices, formatSavedLine, formatWrongGuess, formatTried, formatReveal, formatAmbiguous, MSG_UNKNOWN } from '../js/ui/game-panel.js';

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
  assert.equal(introText('find', 3), 'Click each country as its name appears. 3 tries each.');
  assert.equal(introText('find', 1), 'Click each country as its name appears. 1 try each.');
  assert.equal(introText('find', 5), 'Click each country as its name appears. 5 tries each.');
  assert.equal(introText('name', 3), 'Name each highlighted country. 3 tries each.');
  assert.equal(introText('name', 1), 'Name each highlighted country. 1 try each.');
});

test('regionChoices: World, then Continents, then one group per continent with counts', () => {
  const opts = [
    { id: 'north', label: 'North', kind: 'continent', continent: 'north', count: 4 },
    { id: 'south', label: 'South', kind: 'continent', continent: 'south', count: 1 },
    { id: 'cold', label: 'Cold', kind: 'region', continent: 'north', count: 3 },
    { id: 'icy', label: 'Icy', kind: 'region', continent: 'north', count: 1 },
    { id: 'hot', label: 'Hot', kind: 'region', continent: 'south', count: 1 },
  ];
  assert.deepEqual(regionChoices(opts, 5), [
    { label: null, options: [{ value: '', text: 'World (5)' }] },
    { label: 'Continents', options: [{ value: 'north', text: 'North (4)' }, { value: 'south', text: 'South (1)' }] },
    { label: 'North', options: [{ value: 'cold', text: 'Cold (3)' }, { value: 'icy', text: 'Icy (1)' }] },
    { label: 'South', options: [{ value: 'hot', text: 'Hot (1)' }] },
  ]);
});

test('regionChoices: with no region data, just World', () => {
  assert.deepEqual(regionChoices([], 198), [{ label: null, options: [{ value: '', text: 'World (198)' }] }]);
});

test('Name the country messages', () => {
  assert.equal(formatWrongGuess('Mali', 1240.4), "That's Mali, 1,240 km away");
  assert.equal(formatWrongGuess('Mali', 0), "That's Mali, a neighbour");
  assert.equal(formatWrongGuess('Malta', 0.2 + 5), "That's Malta, 5 km away");
  assert.equal(formatWrongGuess('Mali', null), "That's Mali");
  assert.equal(formatTried('Mali'), "You've tried Mali");
  assert.equal(formatReveal('Mali'), "It's Mali");
  assert.equal(formatAmbiguous(['Republic of the Congo', 'Democratic Republic of the Congo']), 'Which one? Republic of the Congo or Democratic Republic of the Congo');
  assert.equal(formatAmbiguous(['A', 'B', 'C']), 'Which one? A, B or C');
  assert.equal(MSG_UNKNOWN, 'Not a country I know');
});

test('formatSavedLine names the saved mode', () => {
  const s = { found: 12, missed: 1, total: 49, elapsedMs: 190000 };
  assert.equal(formatSavedLine({ ...s, mode: 'name' }), 'Game in progress (Name the country): 12 / 49 found · 1 missed · 3:10');
  assert.equal(formatSavedLine({ ...s, mode: 'find', timer: false }), 'Game in progress (Find the country): 12 / 49 found · 1 missed');
  assert.equal(formatSavedLine(s), 'Game in progress (Find the country): 12 / 49 found · 1 missed · 3:10');
});
