import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initEndPanel } from '../js/ui/end-panel.js';
import { fakeDoc } from './helpers/fake-dom.mjs';

const IDS = ['end-panel', 'ep-title', 'ep-settings', 'ep-summary', 'ep-lists', 'ep-again'];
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
