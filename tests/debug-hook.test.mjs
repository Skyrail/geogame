import { test } from 'node:test';
import assert from 'node:assert/strict';

// Just enough DOM for initDebug to build its panel.
function stub() {
  const el = {
    dataset: {}, style: {}, children: [], className: '', hidden: false, textContent: '', value: '', innerHTML: '', open: false,
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener() {}, append() {}, add() {}, setAttribute() {}, removeAttribute() {},
    querySelector: () => stub(),
  };
  return el;
}
globalThis.document = { createElement: stub, body: stub() };
globalThis.Option = class { constructor(text, value) { this.text = text; this.value = value; } };
globalThis.window = globalThis;
globalThis.setInterval = () => 0; // no 500 ms refresh timer in the test

const { initDebug } = await import('../js/debug.js');
const countries = [{ id: 'FRA', name: 'France', polygons: [] }, { id: 'MLI', name: 'Mali', polygons: [] }];
const make = (extra) => initDebug({ svg: stub(), countries, view: { onChange() {} }, getMicrostateCount: () => 0, ...extra });

test('window.__geogame exists after initDebug and returns plain data from the getters', () => {
  delete globalThis.__geogame;
  make({ getTarget: () => ({ id: 'FRA', name: 'France', polygons: [[1]] }), getChoices: () => [{ id: 'FRA', name: 'France' }, { id: 'MLI' }], getSettings: () => 'Find the country · All 2 countries' });
  const g = globalThis.__geogame;
  assert.ok(g && Object.isFrozen(g));
  assert.deepEqual(g.target(), { id: 'FRA', name: 'France' }); // no polygons or live objects leak out
  assert.deepEqual(g.choices(), [{ id: 'FRA', name: 'France' }, { id: 'MLI', name: 'Mali' }]); // name filled in from the country list
  assert.equal(g.settings(), 'Find the country · All 2 countries');
});

test('the hook reports no game as nulls', () => {
  make({});
  assert.equal(globalThis.__geogame.target(), null);
  assert.equal(globalThis.__geogame.choices(), null);
  assert.equal(globalThis.__geogame.settings(), null);
});

test('main.js only loads debug.js under ?debug', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.match(src, /has\('debug'\)\)\s*\{\s*\n\s*const \{ initDebug \} = await import\('\.\/debug\.js'\)/);
  assert.equal([...src.matchAll(/debug\.js/g)].length, 1);
});

test('target() adds the capital only when getCapital gives one', () => {
  delete globalThis.__geogame;
  make({ getTarget: () => ({ id: 'FRA', name: 'France', polygons: [] }), getCapital: () => 'Paris' });
  assert.deepEqual(globalThis.__geogame.target(), { id: 'FRA', name: 'France', capital: 'Paris' });
  delete globalThis.__geogame;
  make({ getTarget: () => ({ id: 'FRA', name: 'France', polygons: [] }) });
  assert.deepEqual(globalThis.__geogame.target(), { id: 'FRA', name: 'France' });
});

test('countdown() gives the ms left from getCountdown, or null', () => {
  delete globalThis.__geogame;
  make({ getCountdown: () => 12345 });
  assert.equal(globalThis.__geogame.countdown(), 12345);
  delete globalThis.__geogame;
  make({});
  assert.equal(globalThis.__geogame.countdown(), null);
});

test('loadVersion reads version.txt, else falls back to dev', async () => {
  const { loadVersion } = await import('../js/debug.js');
  const ok = (text) => async () => ({ ok: true, text: async () => text });
  assert.equal(await loadVersion(ok('abc1234\n')), 'abc1234');
  assert.equal(await loadVersion(ok('abc1234-dirty')), 'abc1234-dirty');
  assert.equal(await loadVersion(async () => ({ ok: false, text: async () => 'Not found' })), 'dev');
  assert.equal(await loadVersion(ok('<!doctype html><p>404</p>')), 'dev'); // a host's HTML error page served as 200
  assert.equal(await loadVersion(async () => { throw new Error('offline'); }), 'dev');
  assert.equal(await loadVersion(() => assert.fail('no fetch from source'), false), 'dev');
});

test('inVersionedFolder: true under <page>/<version>/js/, false for source and bad URLs', async () => {
  const { inVersionedFolder } = await import('../js/debug.js');
  assert.equal(inVersionedFolder('http://h/geogame/abc1234/js/debug.js', 'http://h/geogame/?seed=1&debug'), true);
  assert.equal(inVersionedFolder('http://h/geogame/js/debug.js', 'http://h/geogame/?debug'), false);
  assert.equal(inVersionedFolder('http://h/js/debug.js', 'http://h/index.html'), false);
  assert.equal(inVersionedFolder('http://h/js/debug.js', undefined), false);
});
