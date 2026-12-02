import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatKm, formatStats, introText, MODE_BLURBS, settingsRows, modeUi, formatAnswer, regionChoices, formatSavedLine, countdownView, bestLine, formatWrongGuess, formatWrongCapital, formatTried, formatReveal, formatAmbiguous, MSG_UNKNOWN } from '../js/ui/game-panel.js';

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
  assert.equal(introText('flag-name', 3), 'Click the country that has each flag. 3 tries each.');
  assert.equal(introText('flag-pick', 3), 'Pick the flag of each highlighted country. 3 tries each.');
  assert.equal(introText('flag-pick', 1), 'Pick the flag of each highlighted country. 1 try each.');
  assert.equal(introText('nonsense', 2), 'Click each country as its name appears. 2 tries each.');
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

test('formatSavedLine marks a saved review', () => {
  const s = { found: 2, missed: 1, total: 7, elapsedMs: 41000 };
  assert.equal(formatSavedLine({ ...s, mode: 'find', kind: 'review' }), 'Game in progress (Find the country, review): 2 / 7 found · 1 missed · 0:41');
  assert.equal(formatSavedLine({ ...s, mode: 'flag-pick', kind: 'review', timer: false }), 'Game in progress (Pick the flag, review): 2 / 7 found · 1 missed');
  assert.equal(formatSavedLine({ ...s, mode: 'name', kind: 'game' }), 'Game in progress (Name the country): 2 / 7 found · 1 missed · 0:41');
});

test('every mode has a tile blurb', () => {
  assert.deepEqual(Object.keys(MODE_BLURBS), ['find', 'name', 'flag-name', 'flag-pick', 'capital-name', 'capital-find', 'flag-match']);
  assert.equal(MODE_BLURBS['flag-match'], 'Drag each flag onto its country');
  assert.equal(MODE_BLURBS['flag-name'], 'Click the country with this flag');
  assert.equal(MODE_BLURBS['flag-pick'], 'Pick the flag of the country');
  assert.equal(MODE_BLURBS['capital-name'], 'Name the capital of a country');
  assert.equal(MODE_BLURBS['capital-find'], 'Click the country for a capital');
  for (const blurb of Object.values(MODE_BLURBS)) assert.ok(blurb.length <= 34, blurb); // one line in a tile (the card must fit 1280 × 720)
});

test('option rows: Difficulty everywhere but Find; Flags beside answers only in Find and Name', () => {
  assert.deepEqual(settingsRows('find'), { level: false, flags: true, flagHint: true, names: false, countdown: true });
  assert.deepEqual(settingsRows('name'), { level: true, flags: true, flagHint: false, names: false, countdown: true });
  assert.deepEqual(settingsRows('flag-name'), { level: false, flags: false, flagHint: false, names: true, countdown: true });
  assert.deepEqual(settingsRows('flag-pick'), { level: true, flags: false, flagHint: false, names: true, countdown: true });
});

test('modeUi: what each mode shows in the game panel', () => {
  assert.deepEqual(modeUi('find'), { label: 'Find:', prompt: true, side: false, wide: false, answer: false, flagQuestion: false, flagGrid: false, tray: false, easy: false, medium: false, hard: false });
  assert.deepEqual(modeUi('name', 'easy'), { label: 'Name:', prompt: false, side: true, wide: false, answer: true, flagQuestion: false, flagGrid: false, tray: false, easy: true, medium: false, hard: false });
  assert.deepEqual(modeUi('flag-name', 'hard'), { label: 'Whose flag?', prompt: false, side: true, wide: false, answer: true, flagQuestion: true, flagGrid: false, tray: false, easy: false, medium: false, hard: false });
  assert.deepEqual(modeUi('flag-pick', 'medium'), { label: 'Pick the flag:', prompt: false, side: true, wide: true, answer: true, flagQuestion: false, flagGrid: true, tray: false, easy: false, medium: false, hard: false });
  assert.equal(modeUi('nonsense').label, 'Find:');
});

test('modeUi: Match the flags has the tray, a side panel and the wide width', () => {
  assert.deepEqual(modeUi('flag-match'), { label: 'Match:', prompt: false, side: true, wide: true, answer: true, flagQuestion: false, flagGrid: false, tray: true, easy: false, medium: false, hard: false });
});

test('modeUi: Pick the flag and Name the capital are wide; the others keep the 300 px panel', () => {
  for (const m of ['find', 'name', 'flag-name', 'capital-find']) assert.equal(modeUi(m).wide, false, m);
  for (const m of ['flag-pick', 'capital-name']) assert.equal(modeUi(m).wide, true, m);
});

test('formatAnswer: Name wording with the flag on', () => {
  const o = { name: 'Mali', flagUrl: 'flags/ml.svg', showFlag: true };
  const flag = { url: 'flags/ml.svg', alt: 'Flag of Mali', className: 'gp-msg-flag' };
  assert.deepEqual(formatAnswer({ type: 'correct' }, o), { text: '✓ Mali', kind: 'correct', flag });
  assert.deepEqual(formatAnswer({ type: 'wrong', km: 1240.4 }, o), { text: "That's Mali, 1,240 km away", kind: 'wrong', flag });
  assert.deepEqual(formatAnswer({ type: 'wrong', km: 0 }, o), { text: "That's Mali, a neighbour", kind: 'wrong', flag });
  assert.deepEqual(formatAnswer({ type: 'reveal' }, o), { text: "It's Mali", kind: 'reveal', flag });
});

test('formatAnswer: flag off gives exactly the M7 messages and no flag', () => {
  const o = { name: 'Mali', flagUrl: 'flags/ml.svg', showFlag: false };
  assert.deepEqual(formatAnswer({ type: 'correct' }, o), { text: '✓ Mali', kind: 'correct', flag: null });
  assert.deepEqual(formatAnswer({ type: 'wrong', km: 1240 }, o), { text: "That's Mali, 1,240 km away", kind: 'wrong', flag: null });
  assert.deepEqual(formatAnswer({ type: 'reveal' }, o), { text: "It's Mali", kind: 'reveal', flag: null });
  assert.equal(formatAnswer({ type: 'correct' }, { name: 'Mali' }).flag, null);
});

test('formatAnswer: Find wording', () => {
  const o = { find: true, flagUrl: 'flags/pl.svg', showFlag: true };
  assert.equal(formatAnswer({ type: 'wrong', km: 1942.2 }, { ...o, name: 'Poland' }).text, '1,942 km out');
  assert.equal(formatAnswer({ type: 'wrong', km: 1942.2 }, { ...o, name: 'Poland' }).flag.alt, 'Flag of Poland');
  assert.equal(formatAnswer({ type: 'reveal' }, { ...o, name: 'Georgia', flagUrl: 'flags/ge.svg' }).text, 'Here is Georgia');
  assert.equal(formatAnswer({ type: 'correct' }, { ...o, name: 'Georgia', flagUrl: 'flags/ge.svg' }).text, '✓ Georgia');
  // a Find click on the ocean names no country, so there is no flag
  assert.deepEqual(formatAnswer({ type: 'wrong', km: 300 }, { find: true, showFlag: true }), { text: '300 km out', kind: 'wrong', flag: null });
});

test('bestLine: the best for the selected options, or none yet; count at or above the region is "all"; the timer is ignored', () => {
  const bests = { 'name|hard|europe|all|3': { found: 47, total: 49, firstTry: 41, timeMs: 723000 }, 'find|-|world|20|1': { found: 20, total: 20, firstTry: 20, timeMs: null } };
  const s = { mode: 'name', level: 'hard', region: 'europe', count: null, maxTries: 3, timer: true };
  assert.equal(bestLine(bests, s, 49), 'Best: 47 / 49 · 41 first try · 12:03');
  assert.equal(bestLine(bests, { ...s, timer: false, count: 50 }, 49), 'Best: 47 / 49 · 41 first try · 12:03');
  assert.equal(bestLine(bests, { ...s, level: 'easy' }, 49), 'No best yet for these options');
  assert.equal(bestLine(bests, { ...s, maxTries: 2 }, 49), 'No best yet for these options');
  assert.equal(bestLine(bests, { ...s, region: 'asia' }, 49), 'No best yet for these options');
  assert.equal(bestLine(bests, { mode: 'find', region: null, count: 20, maxTries: 1 }, 198), 'Best: 20 / 20 · 20 first try');
  assert.equal(bestLine({}, s, 49), 'No best yet for these options');
});

test('formatSavedLine: a practice game says practice', () => {
  const s = { found: 2, missed: 1, total: 7, elapsedMs: 41000 };
  assert.equal(formatSavedLine({ ...s, mode: 'find', kind: 'practice' }), 'Game in progress (Find the country, practice): 2 / 7 found · 1 missed · 0:41');
});

test('capital modes: intro text, option rows and panel parts', () => {
  assert.equal(introText('capital-name', 3), 'Name the capital of each highlighted country. 3 tries each.');
  assert.equal(introText('capital-find', 1), 'Click the country whose capital is named. 1 try each.');
  // Difficulty only for Name the capital; Flags beside answers and Country names on map for both capital modes
  assert.deepEqual(settingsRows('capital-name'), { level: true, flags: true, flagHint: false, names: true, countdown: true });
  assert.deepEqual(settingsRows('capital-find'), { level: false, flags: true, flagHint: false, names: true, countdown: true });
  assert.deepEqual(modeUi('capital-name', 'hard'), { label: 'Capital?', prompt: false, side: true, wide: true, answer: true, flagQuestion: false, flagGrid: false, tray: false, easy: false, medium: false, hard: true });
  assert.deepEqual(modeUi('capital-name', 'easy').easy, true);
  assert.deepEqual(modeUi('capital-find', 'hard'), { label: 'Capital:', prompt: true, side: false, wide: false, answer: false, flagQuestion: false, flagGrid: false, tray: false, easy: false, medium: false, hard: false });
});

test('Country names on map row: the flag and capital modes only', () => {
  const rows = Object.fromEntries(['find', 'name', 'flag-name', 'flag-pick', 'capital-name', 'capital-find'].map((m) => [m, settingsRows(m).names]));
  assert.deepEqual(rows, { find: false, name: false, 'flag-name': true, 'flag-pick': true, 'capital-name': true, 'capital-find': true });
});

test('formatWrongCapital: whose capital it is, then the distance', () => {
  assert.equal(formatWrongCapital('Lima', 'Peru', 1240.4), "That's Lima, the capital of Peru, 1,240 km away");
  assert.equal(formatWrongCapital('Lima', 'Peru', 0), "That's Lima, the capital of Peru, a neighbour");
  assert.equal(formatWrongCapital('Lima', 'Peru', 0.2), "That's Lima, the capital of Peru, 1 km away");
  assert.equal(formatWrongCapital('Lima', 'Peru', null), "That's Lima, the capital of Peru");
  assert.equal(formatWrongCapital('Washington, D.C.', 'United States', 5), "That's Washington, D.C., the capital of United States, 5 km away"); // a comma in the capital's own name
});

test('formatAnswer: Find the capital reveals with "It\'s …" and says ✓ for a correct click', () => {
  const o = { name: 'Kenya', find: true, capital: true };
  assert.equal(formatAnswer({ type: 'reveal' }, o).text, "It's Kenya");
  assert.equal(formatAnswer({ type: 'correct' }, o).text, '✓ Kenya');
  assert.equal(formatAnswer({ type: 'wrong', km: 120.2 }, { ...o, name: 'Chad' }).text, '120 km out');
  assert.equal(formatAnswer({ type: 'reveal' }, { name: 'Kenya', find: true }).text, 'Here is Kenya'); // Find unchanged
});

test('formatSavedLine: a saved timed game names its countdown, after the kind', () => {
  const s = { found: 2, missed: 1, total: 7, elapsedMs: 41000 };
  assert.equal(formatSavedLine({ ...s, mode: 'find', countdown: 20 }), 'Game in progress (Find the country, 20 s per country): 2 / 7 found · 1 missed · 0:41');
  assert.equal(formatSavedLine({ ...s, mode: 'name', kind: 'review', countdown: 10, timer: false }), 'Game in progress (Name the country, review, 10 s per country): 2 / 7 found · 1 missed');
  assert.equal(formatSavedLine({ ...s, mode: 'find', countdown: 0 }), 'Game in progress (Find the country): 2 / 7 found · 1 missed · 0:41'); // unchanged when Off
});

test('countdownView: whole seconds rounded up, the fill, and red in the last 5 s', () => {
  assert.deepEqual(countdownView(20000, 20000), { secs: 20, fill: 1, low: false, mid: false });
  assert.deepEqual(countdownView(18200, 20000), { secs: 19, fill: 0.91, low: false, mid: false });
  assert.deepEqual(countdownView(5000, 20000), { secs: 5, fill: 0.25, low: true, mid: false });
  assert.deepEqual(countdownView(1, 20000), { secs: 1, fill: 0.00005, low: true, mid: false });
  assert.deepEqual(countdownView(0, 20000), { secs: 0, fill: 0, low: true, mid: false });
  assert.equal(countdownView(5001, 20000).low, false);
  assert.deepEqual(countdownView(-50, 10000), { secs: 0, fill: 0, low: true, mid: false }); // never negative
  assert.equal(countdownView(99999, 10000).secs, 10); // never above the total
  assert.equal(countdownView(10000, 20000).mid, true); // half way: amber
  assert.equal(countdownView(10001, 20000).mid, false);
  assert.equal(countdownView(5000, 20000).mid, false); // red takes over
});

test('countdownView: stepped (reduced motion) moves the fill once a second', () => {
  assert.equal(countdownView(18200, 20000, true).fill, 0.95); // 19 s of 20
  assert.equal(countdownView(18900, 20000, true).fill, 0.95); // the same second: the same fill
  assert.equal(countdownView(18000, 20000, true).fill, 0.9);
  assert.equal(countdownView(0, 20000, true).fill, 0);
});

test('formatAnswer: a timed-out reveal says "Time\'s up!" in every mode\'s wording', () => {
  assert.equal(formatAnswer({ type: 'reveal' }, { name: 'Kenya', find: true, timedOut: true }).text, "Time's up! It's Kenya"); // Find: not "Here is"
  assert.equal(formatAnswer({ type: 'reveal' }, { name: 'Nairobi', timedOut: true, capitalOf: 'Kenya', flagName: 'Kenya' }).text, "Time's up! It's Nairobi");
  assert.equal(formatAnswer({ type: 'reveal' }, { name: 'Kenya', find: true }).text, 'Here is Kenya');
  assert.equal(formatAnswer({ type: 'reveal' }, { name: 'Kenya', flagUrl: 'k.svg', showFlag: true, timedOut: true }).flag.alt, 'Flag of Kenya');
});
