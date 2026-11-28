import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initStatsPanel, badgesFor } from '../js/ui/stats-panel.js';
import { emptyStats, recordGame } from '../js/stats.js';
import { fakeDoc } from './helpers/fake-dom.mjs';

const IDS = ['stats-overlay', 'stats-bests', 'stats-recent', 'stats-missed', 'stats-mode', 'stats-reset', 'stats-close', 'data-export-all', 'data-export-game'];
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
