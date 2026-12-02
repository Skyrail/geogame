import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundTrip } from './helpers/util.mjs';
import { DEFAULT_SETTINGS, MODE_OPTIONS, LEVEL_MODES, LEVEL_OPTIONS, MODE_LABELS, LEVEL_LABELS, LEVEL_DESCRIPTIONS, LABEL_MODES, COUNTDOWN_OPTIONS, normaliseSettings, describeSettings } from '../js/settings.js';

test('empty, null and non-object input give the defaults', () => {
  for (const raw of [{}, null, undefined, 'x', 5, [], [1, 2]]) assert.deepEqual(normaliseSettings(raw), DEFAULT_SETTINGS);
});

test('each valid value is kept', () => {
  for (const maxTries of [1, 2, 3, 4, 5]) assert.equal(normaliseSettings({ maxTries }).maxTries, maxTries);
  for (const timer of [true, false]) assert.equal(normaliseSettings({ timer }).timer, timer);
  for (const count of [null, 50, 20, 10]) assert.equal(normaliseSettings({ count }).count, count);
});

test('invalid values fall back to the default for that key only', () => {
  for (const maxTries of [0, 6, 2.5, '3', null, NaN]) assert.equal(normaliseSettings({ maxTries, timer: false }).maxTries, 3);
  assert.equal(normaliseSettings({ maxTries: 6, timer: false }).timer, false);
  assert.equal(normaliseSettings({ timer: 'no' }).timer, true);
  assert.equal(normaliseSettings({ timer: 0 }).timer, true);
  assert.equal(normaliseSettings({ count: 15 }).count, null);
  assert.equal(normaliseSettings({ count: '20' }).count, null);
});

test('unknown keys are dropped; input is not mutated', () => {
  const raw = { maxTries: 4, extra: 1 };
  assert.deepEqual(normaliseSettings(raw), { mode: 'find', level: 'medium', maxTries: 4, timer: true, count: null, region: null, showFlags: true, showNames: true, countdown: 0, flagHint: false, anyOrder: false });
  assert.deepEqual(raw, { maxTries: 4, extra: 1 });
});

test('describeSettings', () => {
  assert.equal(describeSettings(DEFAULT_SETTINGS, 198, 198), 'Find the country · All 198 countries · 3 tries · timer on');
  assert.equal(describeSettings({ maxTries: 1, timer: false, count: 20 }, 198, 198), 'Find the country · 20 countries · 1 try · timer off');
  assert.equal(describeSettings({ maxTries: 5, timer: true, count: 10 }, 198, 198), 'Find the country · 10 countries · 5 tries · timer on');
  assert.equal(describeSettings({}, 198, 198), 'Find the country · All 198 countries · 3 tries · timer on');
});

test('region: valid ids kept; anything else becomes null', () => {
  for (const region of ['europe', 'western-africa', 'caribbean']) assert.equal(normaliseSettings({ region }).region, region);
  for (const region of ['atlantis', 42, '', undefined, null, {}, ['europe']]) assert.equal(normaliseSettings({ region }).region, null);
  assert.equal(normaliseSettings({ maxTries: 2, timer: false, count: 10 }).region, null); // an old settings object
  assert.equal(DEFAULT_SETTINGS.region, null);
});

test('describeSettings with a region', () => {
  const s = (region, count = null) => ({ ...DEFAULT_SETTINGS, region, count });
  assert.equal(describeSettings(s('western-africa'), 16, 198), 'Find the country · Western Africa: all 16 countries · 3 tries · timer on');
  assert.equal(describeSettings(s('western-africa', 10), 16, 198), 'Find the country · Western Africa: 10 of 16 countries · 3 tries · timer on');
  assert.equal(describeSettings(s('micronesia-polynesia', 50), 8, 198), 'Find the country · Micronesia & Polynesia: all 8 countries · 3 tries · timer on');
  assert.equal(describeSettings(s('europe', 20), 49, 198), 'Find the country · Europe: 20 of 49 countries · 3 tries · timer on');
  assert.equal(describeSettings(s('caribbean', 10), 13, 198), 'Find the country · Caribbean: 10 of 13 countries · 3 tries · timer on');
});

test('describeSettings: World cases are unchanged; a bad region reads as World', () => {
  assert.equal(describeSettings(DEFAULT_SETTINGS, 198, 198), 'Find the country · All 198 countries · 3 tries · timer on');
  assert.equal(describeSettings({ ...DEFAULT_SETTINGS, count: 20 }, 198, 198), 'Find the country · 20 countries · 3 tries · timer on');
  assert.equal(describeSettings({ region: 'atlantis' }, 198, 198), 'Find the country · All 198 countries · 3 tries · timer on');
});

test('mode and level: defaults, valid values kept, anything else falls back', () => {
  assert.equal(DEFAULT_SETTINGS.mode, 'find');
  assert.equal(DEFAULT_SETTINGS.level, 'medium');
  for (const mode of MODE_OPTIONS) assert.equal(normaliseSettings({ mode }).mode, mode);
  for (const level of LEVEL_OPTIONS) assert.equal(normaliseSettings({ level }).level, level);
  for (const mode of ['flags', '', 5, null, undefined, {}, ['name']]) assert.equal(normaliseSettings({ mode, level: 'hard' }).mode, 'find');
  for (const level of ['expert', '', 1, null, undefined, ['easy']]) assert.equal(normaliseSettings({ level, mode: 'name' }).level, 'medium');
  assert.equal(normaliseSettings({ mode: 'bad', level: 'hard' }).level, 'hard'); // each key falls back alone
});

test('labels and descriptions cover every option', () => {
  for (const m of MODE_OPTIONS) assert.ok(MODE_LABELS[m]);
  for (const l of LEVEL_OPTIONS) assert.ok(LEVEL_LABELS[l]);
});

test('describeSettings for Name games shows the level; Find ignores it', () => {
  const s = (o) => ({ ...DEFAULT_SETTINGS, ...o });
  assert.equal(describeSettings(s({ mode: 'name', level: 'medium', region: 'europe' }), 49, 198), 'Name the country (medium) · Europe: all 49 countries · 3 tries · timer on');
  assert.equal(describeSettings(s({ mode: 'name', level: 'easy', count: 20 }), 198, 198), 'Name the country (easy) · 20 countries · 3 tries · timer on');
  assert.equal(describeSettings(s({ mode: 'name', level: 'hard', maxTries: 1, timer: false }), 198, 198), 'Name the country (hard) · All 198 countries · 1 try · timer off');
  assert.equal(describeSettings(s({ mode: 'find', level: 'hard' }), 198, 198), 'Find the country · All 198 countries · 3 tries · timer on');
});

test('the seven modes, in tile order (Match the flags last, centred)', () => {
  assert.deepEqual(MODE_OPTIONS, ['find', 'name', 'flag-name', 'flag-pick', 'capital-name', 'capital-find', 'flag-match']);
  assert.deepEqual(MODE_LABELS, {
    find: 'Find the country', name: 'Name the country', 'flag-name': 'Name the flag', 'flag-pick': 'Pick the flag',
    'capital-name': 'Name the capital', 'capital-find': 'Find the capital', 'flag-match': 'Match the flags',
  });
  assert.deepEqual(LEVEL_MODES, ['name', 'flag-pick', 'capital-name']);
  assert.deepEqual(LABEL_MODES, ['flag-name', 'flag-pick', 'flag-match', 'capital-name', 'capital-find']); // the modes that can draw map labels
  assert.deepEqual(LEVEL_DESCRIPTIONS['capital-name'], { easy: 'Pick from 4 nearby capitals', medium: 'Pick from a list of all capitals', hard: 'Type the capital, no suggestions' });
});

test('the capital modes normalise, describe and round-trip; an unknown mode is still Find', () => {
  for (const mode of ['capital-name', 'capital-find']) assert.equal(normaliseSettings({ mode }).mode, mode);
  assert.equal(normaliseSettings({ mode: 'capitals' }).mode, 'find');
  const eu = { ...DEFAULT_SETTINGS, region: 'europe' };
  assert.equal(describeSettings({ ...eu, mode: 'capital-name', level: 'medium' }, 49, 198), 'Name the capital (medium) · Europe: all 49 countries · 3 tries · timer on');
  assert.equal(describeSettings({ ...eu, mode: 'capital-find', level: 'hard' }, 49, 198), 'Find the capital · Europe: all 49 countries · 3 tries · timer on'); // no level
  assert.equal(describeSettings({ ...eu, mode: 'capital-name', level: 'easy' }, 49, 198, { kind: 'review', total: 3 }), 'Review · Name the capital (easy) · Europe: 3 countries · 3 tries · timer on');
  const s = { ...DEFAULT_SETTINGS, mode: 'capital-name', level: 'hard', showNames: false, showFlags: false };
  assert.deepEqual(normaliseSettings(roundTrip(s)), s);
});

test('showFlags: default on; booleans kept; anything else is on', () => {
  assert.equal(DEFAULT_SETTINGS.showFlags, true);
  assert.equal(normaliseSettings({ showFlags: false }).showFlags, false);
  assert.equal(normaliseSettings({ showFlags: true }).showFlags, true);
  for (const showFlags of ['no', 0, 1, null, undefined, [], {}]) assert.equal(normaliseSettings({ showFlags }).showFlags, true);
  assert.equal(normaliseSettings({ showFlags: false, mode: 'bad' }).showFlags, false); // each key falls back alone
});

test('settings survive a JSON round trip (prefs) with showFlags', () => {
  const s = { ...DEFAULT_SETTINGS, mode: 'flag-pick', level: 'hard', showFlags: false, region: 'europe' };
  assert.deepEqual(normaliseSettings(roundTrip(s)), s);
});

test('LEVEL_DESCRIPTIONS covers every level mode and level', () => {
  for (const m of LEVEL_MODES) for (const l of LEVEL_OPTIONS) assert.ok(LEVEL_DESCRIPTIONS[m][l], `${m} ${l}`);
  assert.equal(LEVEL_DESCRIPTIONS.find, undefined);
  assert.equal(LEVEL_DESCRIPTIONS['flag-pick'].hard, 'Pick from 8 flags, including look-alikes');
});

test('describeSettings for the flag modes; showFlags is not mentioned', () => {
  const s = (o) => ({ ...DEFAULT_SETTINGS, ...o });
  assert.equal(describeSettings(s({ mode: 'flag-pick', level: 'hard', region: 'europe' }), 49, 198), 'Pick the flag (hard) · Europe: all 49 countries · 3 tries · timer on');
  assert.equal(describeSettings(s({ mode: 'flag-name', level: 'easy', count: 20 }), 198, 198), 'Name the flag · 20 countries · 3 tries · timer on');
  assert.equal(describeSettings(s({ mode: 'name', showFlags: false }), 198, 198), 'Name the country (medium) · All 198 countries · 3 tries · timer on');
  assert.equal(describeSettings(s({ mode: 'find', showFlags: false }), 198, 198), 'Find the country · All 198 countries · 3 tries · timer on');
});

test('describeSettings for a review: prefix, its own count, round number', () => {
  const rev = (settings, pool, total, round = 1) => describeSettings(settings, pool, 198, { kind: 'review', round, total });
  const eu = { ...DEFAULT_SETTINGS, region: 'europe', count: 10 };
  assert.equal(rev(eu, 49, 7), 'Review · Find the country · Europe: 7 countries · 3 tries · timer on');
  assert.equal(rev(eu, 49, 3, 2), 'Review 2 · Find the country · Europe: 3 countries · 3 tries · timer on');
  assert.equal(rev(DEFAULT_SETTINGS, 198, 7), 'Review · Find the country · 7 countries · 3 tries · timer on');
  assert.equal(rev({ ...DEFAULT_SETTINGS, mode: 'name', level: 'easy', maxTries: 1, timer: false }, 198, 1), 'Review · Name the country (easy) · 1 country · 1 try · timer off');
  assert.equal(rev({ ...DEFAULT_SETTINGS, mode: 'flag-pick', level: 'hard', region: 'caribbean' }, 13, 5, 3), 'Review 3 · Pick the flag (hard) · Caribbean: 5 countries · 3 tries · timer on');
});

test('describeSettings: kind game (or no options) is unchanged and ignores total', () => {
  assert.equal(describeSettings(DEFAULT_SETTINGS, 198, 198, { kind: 'game', total: 7 }), 'Find the country · All 198 countries · 3 tries · timer on');
  assert.equal(describeSettings(DEFAULT_SETTINGS, 198, 198, { total: 7 }), 'Find the country · All 198 countries · 3 tries · timer on');
});

test('showNames: default on; booleans kept; anything else is on', () => {
  assert.equal(DEFAULT_SETTINGS.showNames, true);
  assert.equal(normaliseSettings({ showNames: false }).showNames, false);
  assert.equal(normaliseSettings({ showNames: true }).showNames, true);
  for (const showNames of ['no', 0, 1, null, undefined, [], {}]) assert.equal(normaliseSettings({ showNames }).showNames, true);
  assert.equal(normaliseSettings({ showNames: false, showFlags: 'x' }).showNames, false); // each key falls back alone
});

test('describeSettings: a practice game says Practice and counts its own countries', () => {
  const eu = { ...DEFAULT_SETTINGS, region: 'europe', count: 10 };
  assert.equal(describeSettings(eu, 49, 198, { kind: 'practice', total: 3 }), 'Practice · Find the country · Europe: 3 countries · 3 tries · timer on');
  assert.equal(describeSettings(DEFAULT_SETTINGS, 198, 198, { kind: 'practice', total: 1 }), 'Practice · Find the country · 1 country · 3 tries · timer on');
});

test('countdown: Off by default; 0, 10, 20, 30, 60 are kept; anything else is Off', () => {
  assert.equal(DEFAULT_SETTINGS.countdown, 0);
  assert.deepEqual(COUNTDOWN_OPTIONS, [0, 10, 20, 30, 60]);
  for (const countdown of COUNTDOWN_OPTIONS) assert.equal(normaliseSettings({ countdown }).countdown, countdown);
  for (const countdown of [5, 15, 90, -10, '20', null, undefined, NaN, [], {}, true]) assert.equal(normaliseSettings({ countdown }).countdown, 0, String(countdown));
  assert.equal(normaliseSettings({ countdown: 20, mode: 'bad' }).countdown, 20); // each key falls back alone
  assert.equal(normaliseSettings(null).countdown, 0); // an old save or prefs has no limit
});

test('describeSettings: a countdown adds "· 20 s per country" last, and only when on', () => {
  const eu = { ...DEFAULT_SETTINGS, region: 'europe' };
  assert.equal(describeSettings(eu, 49, 198), 'Find the country · Europe: all 49 countries · 3 tries · timer on');
  assert.equal(describeSettings({ ...eu, countdown: 0 }, 49, 198), 'Find the country · Europe: all 49 countries · 3 tries · timer on');
  assert.equal(describeSettings({ ...eu, countdown: 20 }, 49, 198), 'Find the country · Europe: all 49 countries · 3 tries · timer on · 20 s per country');
  assert.equal(describeSettings({ ...eu, timer: false, countdown: 60 }, 49, 198), 'Find the country · Europe: all 49 countries · 3 tries · timer off · 60 s per country');
  assert.equal(describeSettings({ ...eu, mode: 'name', level: 'hard', countdown: 10 }, 49, 198, { kind: 'review', total: 3 }), 'Review · Name the country (hard) · Europe: 3 countries · 3 tries · timer on · 10 s per country');
  assert.equal(describeSettings({ ...DEFAULT_SETTINGS, countdown: 30 }, 198, 198), 'Find the country · All 198 countries · 3 tries · timer on · 30 s per country');
});

test('a countdown survives a prefs round trip through JSON', () => {
  const s = { ...DEFAULT_SETTINGS, mode: 'capital-find', countdown: 30 };
  assert.deepEqual(normaliseSettings(roundTrip(s)), s);
});

// --- M17: map prefs ---
import { DEFAULT_MAP, normaliseMapPrefs, centreLabel, PROJECTION_LABELS, PROJECTION_IDS } from '../js/map-prefs.js';
import { bestKey } from '../js/stats.js';

test('map prefs: defaults, and bad values fall back', () => {
  assert.deepEqual(normaliseMapPrefs(null), DEFAULT_MAP);
  assert.deepEqual(normaliseMapPrefs({ projection: 'mercator', centre: 'pacific' }), { projection: 'mercator', centre: 'pacific' });
  assert.deepEqual(normaliseMapPrefs({ projection: 'globe', centre: 'JPN' }), DEFAULT_MAP);
  assert.deepEqual(normaliseMapPrefs({ projection: 5, centre: 7 }), DEFAULT_MAP);
  assert.deepEqual(normaliseMapPrefs([1, 2]), DEFAULT_MAP);
  assert.equal(normaliseMapPrefs({ centre: 'JPN' }).centre, null); // a country id from the first version of the option
  assert.equal(normaliseMapPrefs({ centre: 'pacific' }).centre, 'pacific');
});

test('map prefs: every projection has its label, and the centre label is Greenwich or the name', () => {
  for (const id of PROJECTION_IDS) assert.ok(PROJECTION_LABELS[id], id);
  assert.equal(PROJECTION_LABELS['winkel-tripel'], 'Winkel Tripel (balanced)');
  assert.deepEqual(PROJECTION_IDS, ['winkel-tripel', 'mercator']); // the default first (Equal Earth was dropped)
  assert.equal(centreLabel(null), 'Greenwich');
  assert.equal(centreLabel('pacific'), 'Pacific');
  assert.equal(centreLabel('JPN'), 'Greenwich');
});

test('the projection and centre are not in the settings, the best key or the settings line', () => {
  const s = normaliseSettings({ projection: 'mercator', centre: 'pacific', mode: 'find' });
  assert.ok(!('projection' in s) && !('centre' in s));
  assert.equal(bestKey({ ...s, projection: 'mercator', centre: 'JPN' }, 198), bestKey(s, 198));
  assert.equal(describeSettings({ ...s, projection: 'mercator', centre: 'JPN' }, 198), describeSettings(s, 198));
});

// --- M18: flag hint in Find ---
import { settingsRows } from '../js/ui/game-panel.js';
test('flagHint: Off by default, normalised, and shown only as a Find option', () => {
  assert.equal(DEFAULT_SETTINGS.flagHint, false);
  assert.equal(normaliseSettings({ flagHint: true }).flagHint, true);
  for (const bad of ['yes', 1, null, undefined]) assert.equal(normaliseSettings({ flagHint: bad }).flagHint, false);
  assert.equal(settingsRows('find').flagHint, true);
  for (const m of MODE_OPTIONS.filter((x) => x !== 'find')) assert.equal(settingsRows(m).flagHint, false, m);
});

test('flagHint: the best key and the settings line change only for Find with it on', () => {
  const find = normaliseSettings({ mode: 'find' });
  assert.equal(bestKey(find, 198), 'find|-|world|all|3'); // unchanged
  assert.equal(bestKey({ ...find, flagHint: true }, 198), 'find|-|world|all|3|fh');
  assert.equal(bestKey({ ...find, flagHint: true, countdown: 20 }, 198), 'find|-|world|all|3|t20|fh');
  assert.equal(bestKey({ ...normaliseSettings({ mode: 'name' }), flagHint: true }, 198), bestKey(normaliseSettings({ mode: 'name' }), 198));
  assert.equal(describeSettings(find, 198), 'Find the country · All 198 countries · 3 tries · timer on');
  assert.equal(describeSettings({ ...find, flagHint: true }, 198), 'Find the country · All 198 countries · 3 tries · timer on · flag hint');
  assert.ok(!describeSettings({ mode: 'name', flagHint: true }, 198).includes('flag hint'));
});

test('Match the flags: no countdown anywhere (settings line, best key, row)', () => {
  const m = normaliseSettings({ mode: 'flag-match', countdown: 20, level: 'hard' });
  assert.equal(describeSettings(m, 198), 'Match the flags · All 198 countries · 3 tries · timer on');
  assert.equal(bestKey(m, 198), 'flag-match|-|world|all|3');
  assert.equal(settingsRows('flag-match').countdown, false);
  assert.equal(settingsRows('flag-match').level, false);
  assert.equal(settingsRows('flag-match').flags, false);
  assert.equal(settingsRows('flag-match').names, true);
});

// --- M21: Name the country in any order
import { isAnyOrder, hasCountdown as hasCountdownFor, ORDER_LABELS } from '../js/settings.js';

test('anyOrder: Off by default; booleans kept; anything else is Off', () => {
  assert.equal(normaliseSettings(null).anyOrder, false);
  assert.equal(normaliseSettings({ anyOrder: true }).anyOrder, true);
  for (const bad of ['yes', 1, null, undefined, []]) assert.equal(normaliseSettings({ anyOrder: bad }).anyOrder, false);
  assert.equal(normaliseSettings(JSON.parse(JSON.stringify(normaliseSettings({ mode: 'name', anyOrder: true })))).anyOrder, true);
});

test('anyOrder only means something in Name the country', () => {
  assert.equal(isAnyOrder({ mode: 'name', anyOrder: true }), true);
  for (const mode of MODE_OPTIONS.filter((m) => m !== 'name')) assert.equal(isAnyOrder({ mode, anyOrder: true }), false, mode);
  assert.equal(isAnyOrder({ mode: 'name', anyOrder: false }), false);
  assert.deepEqual(Object.keys(ORDER_LABELS), ['game', 'you']);
});

test('hasCountdown takes the settings: not Match the flags, not any-order games', () => {
  assert.equal(hasCountdownFor({ mode: 'find' }), true);
  assert.equal(hasCountdownFor({ mode: 'name', anyOrder: false }), true);
  assert.equal(hasCountdownFor({ mode: 'name', anyOrder: true }), false);
  assert.equal(hasCountdownFor({ mode: 'find', anyOrder: true }), true); // the option is ignored outside Name the country
  assert.equal(hasCountdownFor({ mode: 'flag-match' }), false);
});

test('describeSettings: any order is the last part, and only for Name the country; its countdown is ignored', () => {
  const base = { mode: 'name', level: 'medium', region: 'europe', count: null, maxTries: 3, timer: true };
  assert.equal(describeSettings(base, 46), 'Name the country (medium) · Europe: all 46 countries · 3 tries · timer on');
  assert.equal(describeSettings({ ...base, anyOrder: true }, 46), 'Name the country (medium) · Europe: all 46 countries · 3 tries · timer on · any order');
  assert.equal(describeSettings({ ...base, anyOrder: true, countdown: 20 }, 46), 'Name the country (medium) · Europe: all 46 countries · 3 tries · timer on · any order');
  assert.equal(describeSettings({ ...base, mode: 'find', anyOrder: true }, 46), 'Find the country · Europe: all 46 countries · 3 tries · timer on');
});
