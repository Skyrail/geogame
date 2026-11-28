import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initEndPanel } from '../js/ui/end-panel.js';
import { fakeDoc } from './helpers/fake-dom.mjs';

const IDS = ['end-panel', 'ep-title', 'ep-settings', 'ep-summary', 'ep-lists', 'ep-again', 'ep-review', 'ep-badge'];
const stats = { found: 1, missed: 2, total: 3, remaining: 0, firstTry: 1 };
const missed = [{ id: 'MLI', name: 'Mali' }, { id: 'ALB', name: 'Albania' }];
const flagUrl = (id) => `flags/${id.toLowerCase()}.svg`;

function show(extra = {}) {
  const doc = fakeDoc(IDS);
  const panel = initEndPanel(doc);
  panel.showEnd({ stats, timeMs: 1000, missed, unreached: [{ id: 'FRA', name: 'France' }], endedEarly: true, ...extra }, {});
  const lists = doc.els['ep-lists'];
  const buttons = (section) => lists.children[section].find((e) => e.tagName === 'BUTTON');
  return { doc, lists, buttons };
}

test('missed list: each entry has a small flag before its name when flags are asked for', () => {
  const { buttons } = show({ showFlags: true, flagUrl });
  const [first, second] = buttons(0);
  assert.equal(first.dataset.id, 'ALB');            // sorted by name
  assert.equal(first.children[0].tagName, 'IMG');
  assert.equal(first.children[0].src, 'flags/alb.svg');
  assert.equal(first.children[0].alt, '');
  assert.equal(first.children[1], 'Albania');
  assert.equal(second.children[0].src, 'flags/mli.svg');
  assert.equal(first.textContent, 'Albania');
});

test('missed list: no flags by default, or with showFlags off, or without a flagUrl', () => {
  for (const extra of [{}, { showFlags: false, flagUrl }, { showFlags: true }]) {
    const { buttons } = show(extra);
    for (const b of buttons(0)) {
      assert.equal(b.children.length, 1, JSON.stringify(Object.keys(extra)));
      assert.equal(typeof b.children[0], 'string');
    }
  }
});

test('the not-reached list never gets flags', () => {
  const { buttons } = show({ showFlags: true, flagUrl });
  for (const b of buttons(1)) assert.equal(typeof b.children[0], 'string');
});

test('an empty missed list still says so', () => {
  const { lists } = show({ missed: [], endedEarly: false, unreached: [], showFlags: true, flagUrl });
  assert.match(lists.children[0].textContent, /Perfect game/);
});

const names = (doc, section) => doc.els['ep-lists'].children[section].find((e) => e.tagName === 'BUTTON').map((b) => b.dataset.id);
const headings = (doc) => doc.els['ep-lists'].children.map((s) => s.find((e) => e.tagName === 'H3')[0].textContent);
const shaky = [{ id: 'ITA', name: 'Italy' }, { id: 'DEU', name: 'Germany' }];

test('Review button: hidden for an empty set, "Review 1 country" for one, "Review N countries" for more', () => {
  let { doc } = show({ reviewCount: 0 });
  assert.equal(doc.els['ep-review'].hidden, true);
  ({ doc } = show({ reviewCount: 1 }));
  assert.equal(doc.els['ep-review'].hidden, false);
  assert.equal(doc.els['ep-review'].textContent, 'Review 1 country');
  ({ doc } = show({ reviewCount: 4 }));
  assert.equal(doc.els['ep-review'].textContent, 'Review 4 countries');
  ({ doc } = show());   // not given: no button
  assert.equal(doc.els['ep-review'].hidden, true);
});

test('Review button calls onReview; Play again still calls onPlayAgain', () => {
  const doc = fakeDoc(IDS);
  const calls = [];
  initEndPanel(doc).showEnd({ stats, timeMs: 0, reviewCount: 2 }, { onReview: () => calls.push('review'), onPlayAgain: () => calls.push('again') });
  doc.els['ep-review'].onclick();
  doc.els['ep-again'].onclick();
  assert.deepEqual(calls, ['review', 'again']);
});

test('"Took more than one try" list: between Missed and Not reached, sorted, with flags like Missed', () => {
  const { doc, buttons } = show({ showShaky: true, shaky, showFlags: true, flagUrl });
  assert.deepEqual(headings(doc), ['Missed (2)', 'Took more than one try (2)', 'Not reached (1)']);
  assert.deepEqual(names(doc, 1), ['DEU', 'ITA']);   // sorted by name
  const [first] = buttons(1);
  assert.equal(first.children[0].tagName, 'IMG');
  assert.equal(first.children[0].src, 'flags/deu.svg');
});

test('"Took more than one try" list: plain without flags, "None." when empty, hidden when the game had one try', () => {
  const plain = show({ showShaky: true, shaky });
  for (const b of plain.buttons(1)) assert.equal(typeof b.children[0], 'string');
  const none = show({ showShaky: true, shaky: [], endedEarly: false });
  assert.deepEqual(headings(none.doc), ['Missed (2)', 'Took more than one try (0)']);
  assert.equal(none.doc.els['ep-lists'].children[1].textContent, 'Took more than one try (0)None.');
  const oneTry = show({ showShaky: false, shaky });
  assert.deepEqual(headings(oneTry.doc), ['Missed (2)', 'Not reached (1)']);
});

test('titles: game and review, finished and ended early', () => {
  const title = (extra) => show(extra).doc.els['ep-title'].textContent;
  assert.equal(title({ endedEarly: false }), 'All done!');
  assert.equal(title({ endedEarly: true }), 'Game ended');
  assert.equal(title({ kind: 'review', endedEarly: false }), 'Review done!');
  assert.equal(title({ kind: 'review', endedEarly: true }), 'Review ended');
  assert.equal(title({ kind: 'practice', endedEarly: false }), 'Practice done!');
  assert.equal(title({ kind: 'practice', endedEarly: true }), 'Practice ended');
});

test('Review again button: names the count; a clean finished review says "All cleared!" and has no button', () => {
  const again = show({ kind: 'review', reviewCount: 2 }).doc.els['ep-review'];
  assert.equal(again.textContent, 'Review again (2 countries)');
  assert.equal(again.hidden, false);
  assert.equal(show({ kind: 'review', reviewCount: 1 }).doc.els['ep-review'].textContent, 'Review again (1 country)');
  const clean = show({ kind: 'review', missed: [], unreached: [], endedEarly: false, reviewCount: 0 });
  assert.equal(clean.doc.els['ep-review'].hidden, true);
  assert.match(clean.lists.children[0].textContent, /None\. All cleared!/);
});

test('empty Missed text: game "Perfect game!", ended early "None." (review too)', () => {
  assert.match(show({ missed: [], endedEarly: false }).lists.children[0].textContent, /None\. Perfect game!/);
  assert.match(show({ missed: [], endedEarly: true, kind: 'review' }).lists.children[0].textContent, /None\.$/);
  assert.doesNotMatch(show({ missed: [], endedEarly: true }).lists.children[0].textContent, /Perfect|cleared/);
});

test('New best! badge only when newBest; a Best row only with bestText', () => {
  let { doc } = show();
  assert.equal(doc.els['ep-badge'].hidden, true);
  assert.ok(!doc.els['ep-summary'].children.some((c) => c.textContent === 'Best'));
  ({ doc } = show({ newBest: true }));
  assert.equal(doc.els['ep-badge'].hidden, false);
  ({ doc } = show({ bestText: '47 / 49 · 41 first try · 12:03' }));
  const cells = doc.els['ep-summary'].children.map((c) => c.textContent);
  assert.deepEqual(cells.slice(-2), ['Best', '47 / 49 · 41 first try · 12:03']);
});
