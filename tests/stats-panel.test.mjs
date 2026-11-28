import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initStatsPanel, badgesFor } from '../js/ui/stats-panel.js';
import { emptyStats, recordGame } from '../js/stats.js';
import { fakeDoc } from './helpers/fake-dom.mjs';

const IDS = ['stats-overlay', 'stats-bests', 'stats-recent', 'stats-missed', 'stats-mode', 'stats-reset', 'stats-close', 'data-export-all', 'data-export-game', 'data-load', 'data-file', 'data-main', 'data-import-card', 'data-summary', 'data-left', 'data-choices', 'data-import-go', 'data-cancel', 'data-message'];
const NAMES = { FRA: 'France', MLI: 'Mali', DEU: 'Germany' };
const nameOf = (id) => NAMES[id];
const g = { mode: 'find', level: 'medium', region: null, count: null, maxTries: 3, poolSize: 198, kind: 'game', endedEarly: false, found: 3, total: 3,
  firstTry: 2, missed: 0, timeMs: 61000, line: 'Find the country · All 198 countries · 3 tries · timer on', date: '2026-11-28T18:15:00Z', results: [] };
const res = (id, outcome, tries = 1) => ({ id, outcome, tries });

function stats() {
  let { stats: st } = recordGame(emptyStats(), { ...g, results: [res('FRA', 'missed', 3), res('DEU', 'found', 2)], date: '2026-11-20T10:00:00Z' });
  ({ stats: st } = recordGame(st, { ...g, kind: 'review', results: [res('FRA', 'missed', 3)], date: '2026-11-27T10:00:00Z' }));
  ({ stats: st } = recordGame(st, { ...g, mode: 'flag-pick', endedEarly: true, results: [res('MLI', 'missed', 1)], date: '2026-11-28T10:00:00Z' }));
  return st;
}

function setup(extra = {}) {
  const doc = fakeDoc(IDS);
  doc.els['stats-overlay'].hidden = true;
  const calls = { closed: 0, reset: 0 };
  calls.exports = [];
  const panel = initStatsPanel({ onClose: () => { calls.closed++; }, onReset: () => { calls.reset++; return emptyStats(); }, onExport: (k) => calls.exports.push(k) }, doc);
  const data = { stats: stats(), mode: 'find', nameOf, flagUrl: null, hasSavedGame: true, ...extra };
  return { doc, panel, calls, data, texts: (id) => doc.els[id].children.map((li) => li.textContent) };
}

test('badgesFor: Best, Review, Practice, Ended early', () => {
  assert.deepEqual(badgesFor({ kind: 'game', best: true, endedEarly: false }), ['Best']);
  assert.deepEqual(badgesFor({ kind: 'review', best: false, endedEarly: true }), ['Review', 'Ended early']);
  assert.deepEqual(badgesFor({ kind: 'practice', best: false, endedEarly: false }), ['Practice']);
  assert.deepEqual(badgesFor({ kind: 'game', best: false, endedEarly: false }), []);
});

test('open: shows the panel and lists bests, recent games (newest first, with badges) and the weakest', () => {
  const { doc, panel, data, texts } = setup();
  panel.open(data);
  assert.equal(doc.els['stats-overlay'].hidden, false);
  assert.equal(panel.isOpen, true);
  assert.equal(doc.els['stats-close'].focused, 1);
  const bests = texts('stats-bests');
  assert.equal(bests.length, 1); // only the finished normal game set a best
  assert.match(bests[0], /3 \/ 3 · 2 first try · 1:01/);
  const recent = texts('stats-recent');
  assert.equal(recent.length, 3);
  assert.match(recent[0], /Ended early/);   // 28 Nov, newest first
  assert.match(recent[1], /Review/);
  assert.match(recent[2], /Best/);
  assert.deepEqual(texts('stats-missed').map((t) => t.replace(/\s+/g, ' ')), ['Francemissed 2 of 2', 'Germanymissed 0 of 1 · shaky 1']);
});

test('Most missed follows the mode select', () => {
  const { doc, panel, data, texts } = setup();
  panel.open(data);
  doc.els['stats-mode'].value = 'flag-pick';
  doc.els['stats-mode'].emit('change');
  assert.deepEqual(texts('stats-missed'), ['Malimissed 1 of 1']);
  doc.els['stats-mode'].value = 'name';
  doc.els['stats-mode'].emit('change');
  assert.deepEqual(texts('stats-missed'), ['Nothing missed yet.']);
  panel.open({ ...data, mode: 'flag-pick' }); // opens on the card's mode
  assert.equal(doc.els['stats-mode'].value, 'flag-pick');
});

test('flags beside the most-missed names when a flagUrl is given', () => {
  const { doc, panel, data } = setup({ flagUrl: (id) => `flags/${id}.svg` });
  panel.open(data);
  const img = doc.els['stats-missed'].children[0].find((e) => e.tagName === 'IMG');
  assert.equal(img.length, 1);
  assert.equal(img[0].src, 'flags/FRA.svg');
});

test('empty stats show empty states', () => {
  const { panel, data, texts } = setup({ stats: emptyStats() });
  panel.open(data);
  assert.deepEqual(texts('stats-bests'), ['No bests yet.']);
  assert.deepEqual(texts('stats-recent'), ['No games yet.']);
  assert.deepEqual(texts('stats-missed'), ['Nothing missed yet.']);
});

test('Close and Esc close the panel and call onClose; Esc does nothing when closed', () => {
  const { doc, panel, calls, data } = setup();
  doc.emit('keydown', { key: 'Escape' });
  assert.equal(calls.closed, 0);
  panel.open(data);
  doc.emit('keydown', { key: 'Escape' });
  assert.equal(doc.els['stats-overlay'].hidden, true);
  assert.equal(calls.closed, 1);
  panel.open(data);
  doc.els['stats-close'].emit('click');
  assert.equal(doc.els['stats-overlay'].hidden, true);
  assert.equal(calls.closed, 2);
});

test('Reset stats needs two clicks, then shows the empty state', () => {
  const { doc, panel, calls, data, texts } = setup();
  panel.open(data);
  const btn = doc.els['stats-reset'];
  btn.emit('click');
  assert.equal(btn.textContent, 'Really reset?');
  assert.equal(calls.reset, 0);
  btn.emit('click');
  assert.equal(calls.reset, 1);
  assert.equal(btn.textContent, 'Reset stats');
  assert.deepEqual(texts('stats-recent'), ['No games yet.']);
});

test('export buttons call onExport with their kind; Export saved game is disabled without a saved game', () => {
  const { doc, panel, calls, data } = setup();
  panel.open(data);
  assert.ok(!doc.els['data-export-all'].disabled);
  doc.els['data-export-all'].emit('click');
  doc.els['data-export-game'].emit('click');
  assert.deepEqual(calls.exports, ['everything', 'game']);
  calls.exports.length = 0;
  panel.open({ ...data, hasSavedGame: false });
  assert.equal(doc.els['data-export-game'].disabled, true);
  doc.els['data-export-game'].emit('click');
  assert.deepEqual(calls.exports, []);
  doc.els['data-export-all'].emit('click'); // Export everything always works
  assert.deepEqual(calls.exports, ['everything']);
});

test('Reset stats is disabled when there are no stats, and after a reset', () => {
  const { doc, panel, calls, data } = setup();
  panel.open({ ...data, stats: emptyStats() });
  assert.equal(doc.els['stats-reset'].disabled, true);
  doc.els['stats-reset'].emit('click');
  assert.equal(doc.els['stats-reset'].classList !== undefined && doc.els['stats-reset'].className.includes('confirm'), false); // no confirm prompt
  assert.equal(calls.reset, 0);
  panel.open(data);
  assert.ok(!doc.els['stats-reset'].disabled);
  doc.els['stats-reset'].emit('click');
  doc.els['stats-reset'].emit('click');
  assert.equal(doc.els['stats-reset'].disabled, true); // reset done: nothing left to reset
});

// --- Import ---
const flush = () => new Promise((r) => setTimeout(r, 0));
function importSetup(plan, applyResult) {
  const doc = fakeDoc(IDS);
  doc.els['stats-overlay'].hidden = true;
  const calls = { picker: 0, prepared: [], applied: [] };
  doc.els['data-file'].click = () => { calls.picker++; };
  const panel = initStatsPanel({
    onPrepareImport: (text) => { calls.prepared.push(text); return typeof plan === 'function' ? plan(text) : plan; },
    onApplyImport: (choices) => { calls.applied.push(choices); return applyResult ?? { ok: true, message: 'Imported: stats', stats: emptyStats(), hasSavedGame: false }; },
  }, doc);
  panel.open({ stats: stats(), mode: 'find', nameOf, flagUrl: null, hasSavedGame: false });
  const choose = async (file) => { doc.els['data-file'].files = [file]; doc.els['data-file'].emit('change'); await flush(); };
  const file = (text, size = text.length) => ({ size, text: async () => text });
  const buttons = () => doc.els['data-choices'].children.flatMap((g) => g.children.filter((c) => c.tagName === 'BUTTON'));
  const button = (label) => buttons().find((b) => b.textContent.startsWith(label));
  return { doc, panel, calls, choose, file, buttons, button };
}
const PLAN = { ok: true, lines: ['Stats: 3 games, 2 bests', 'Settings'], left: [], exportedAt: '2026-11-28T18:15:00Z', statsConflict: false, game: null };

test('Import… opens the file chooser', () => {
  const { doc, calls } = importSetup(PLAN);
  doc.els['data-load'].emit('click');
  assert.equal(calls.picker, 1);
});

test('a rejected file shows its message in the panel, no card, nothing applied', async () => {
  const { doc, calls, choose, file } = importSetup({ ok: false, error: 'This file is from a different version of the game' });
  await choose(file('{}'));
  assert.equal(doc.els['data-message'].textContent, 'This file is from a different version of the game');
  assert.equal(doc.els['data-message'].hidden, false);
  assert.equal(doc.els['data-message'].dataset.kind, 'error');
  assert.equal(doc.els['data-import-card'].hidden, true);
  assert.equal(calls.applied.length, 0);
});

test('an oversized file is refused without being read or parsed', async () => {
  const { doc, calls, choose } = importSetup(PLAN);
  let read = false;
  await choose({ size: 3 * 1024 * 1024, text: async () => { read = true; return ''; } });
  assert.match(doc.els['data-message'].textContent, /too big/);
  assert.equal(read, false);
  assert.equal(calls.prepared.length, 0);
});

test('the summary card lists what the file holds, when it was exported and what was left out; Import applies; Cancel does not', async () => {
  const { doc, calls, choose, file } = importSetup({ ...PLAN, left: ['saved game (unknown mode "x")'] });
  await choose(file('{"x":1}'));
  assert.equal(doc.els['data-import-card'].hidden, false);
  assert.equal(doc.els['data-main'].hidden, true); // the card replaces the section's body
  assert.deepEqual(doc.els['data-summary'].children.slice(0, 2).map((li) => li.textContent), ['Stats: 3 games, 2 bests', 'Settings']);
  assert.match(doc.els['data-summary'].children[2].textContent, /^Exported 28 Nov/);
  assert.equal(doc.els['data-left'].textContent, 'Left out: saved game (unknown mode "x")');
  assert.equal(doc.els['data-import-go'].hidden, false);
  assert.ok(!doc.els['data-import-go'].disabled);
  doc.els['data-cancel'].emit('click');
  assert.equal(doc.els['data-import-card'].hidden, true);
  assert.equal(doc.els['data-main'].hidden, false);
  assert.equal(calls.applied.length, 0);
  await choose(file('{"x":1}'));
  doc.els['data-import-go'].emit('click');
  assert.deepEqual(calls.applied, [{}]);
  assert.equal(doc.els['data-message'].textContent, 'Imported: stats');
  assert.equal(doc.els['data-import-card'].hidden, true);
});

test('stats here already: Merge imports at once; Replace needs a second click', async () => {
  const { doc, calls, choose, file, button } = importSetup({ ...PLAN, statsConflict: true });
  await choose(file('{}'));
  assert.deepEqual(doc.els['data-choices'].children.length, 1);
  assert.equal(doc.els['data-import-go'].hidden, true); // the one choice imports by itself
  assert.ok(button('Merge') && button('Replace'));
  button('Replace').emit('click');
  assert.equal(button('Really replace?').textContent, 'Really replace?');
  assert.equal(calls.applied.length, 0);
  button('Really replace?').emit('click');
  assert.deepEqual(calls.applied, [{ stats: 'replace' }]);
  await choose(file('{}'));
  button('Merge').emit('click');
  assert.deepEqual(calls.applied.at(-1), { stats: 'merge' });
});

test('a saved game here: the card names both games; Keep leaves it, Replace needs two clicks', async () => {
  const { doc, calls, choose, file, button } = importSetup({ ...PLAN, game: { file: 'Name the capital (medium), 12 of 50', here: 'Find the country, 7 of 49' } });
  await choose(file('{}'));
  assert.equal(doc.els['data-choices'].children[0].children[0].textContent, 'Replace Find the country, 7 of 49 (saved here) with Name the capital (medium), 12 of 50 (from the file)?');
  button('Keep my saved game').emit('click');
  assert.deepEqual(calls.applied, [{ game: 'keep' }]);
  await choose(file('{}'));
  button('Replace saved game').emit('click');
  assert.equal(calls.applied.length, 1);
  button('Really replace?').emit('click');
  assert.deepEqual(calls.applied.at(-1), { game: 'replace' });
});

test('with no saved game here the file\'s game imports without asking', async () => {
  const { doc, choose, file } = importSetup({ ...PLAN, game: { file: 'Find the country, 7 of 49', here: null } });
  await choose(file('{}'));
  assert.equal(doc.els['data-choices'].children.length, 0);
  assert.equal(doc.els['data-import-go'].hidden, false);
});

test('two choices: Import stays disabled until both are made', async () => {
  const { doc, calls, choose, file, button } = importSetup({ ...PLAN, statsConflict: true, game: { file: 'B', here: 'A' } });
  await choose(file('{}'));
  assert.equal(doc.els['data-import-go'].hidden, false);
  assert.equal(doc.els['data-import-go'].disabled, true);
  button('Merge').emit('click');
  assert.equal(calls.applied.length, 0);
  assert.equal(doc.els['data-import-go'].disabled, true);
  button('Keep my saved game').emit('click');
  assert.equal(doc.els['data-import-go'].disabled, false);
  assert.equal(button('Merge').getAttribute('aria-pressed'), 'true');
  doc.els['data-import-go'].emit('click');
  assert.deepEqual(calls.applied, [{ stats: 'merge', game: 'keep' }]);
});

test('after an import the panel shows the new stats; a failed apply reports its error and changes nothing', async () => {
  const fresh = recordGame(emptyStats(), { mode: 'find', level: 'medium', region: null, count: null, maxTries: 3, poolSize: 198, kind: 'game', endedEarly: false, found: 1, total: 1, firstTry: 1, missed: 0, timeMs: null, line: 'NEWLINE', date: '2026-11-29T10:00:00Z', results: [] }).stats;
  let t = importSetup(PLAN, { ok: true, message: 'Imported: stats', stats: fresh, hasSavedGame: true });
  await t.choose(t.file('{}'));
  t.doc.els['data-import-go'].emit('click');
  assert.match(t.doc.els['stats-recent'].children[0].textContent, /NEWLINE/);
  assert.ok(!t.doc.els['data-export-game'].disabled); // a saved game exists now
  t = importSetup(PLAN, { ok: false, error: "Couldn't save that: the browser refused to store it" });
  await t.choose(t.file('{}'));
  t.doc.els['data-import-go'].emit('click');
  assert.equal(t.doc.els['data-message'].textContent, "Couldn't save that: the browser refused to store it");
  assert.equal(t.doc.els['data-message'].dataset.kind, 'error');
  assert.equal(t.doc.els['data-main'].hidden, false);
});
