import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TAP_SLOP, isTap, nextIndex, resolveDrop } from '../js/ui/flag-tray.js';

test('a press that moves under 4 px is a tap, 4 px or more is a drag', () => {
  assert.equal(TAP_SLOP, 4);
  assert.equal(isTap({ x: 10, y: 10 }, { x: 10, y: 10 }), true);
  assert.equal(isTap({ x: 10, y: 10 }, { x: 12, y: 12 }), true);   // 2.8 px
  assert.equal(isTap({ x: 10, y: 10 }, { x: 13, y: 13 }), false);  // 4.2 px
  assert.equal(isTap({ x: 0, y: 0 }, { x: 4, y: 0 }), false);
});

test('keyboard: arrows move round the tray, Home and End jump, other keys do nothing', () => {
  assert.equal(nextIndex(0, 'ArrowRight', 8), 1);
  assert.equal(nextIndex(7, 'ArrowRight', 8), 0);
  assert.equal(nextIndex(0, 'ArrowLeft', 8), 7);
  assert.equal(nextIndex(3, 'ArrowDown', 8), 4);
  assert.equal(nextIndex(3, 'ArrowUp', 8), 2);
  assert.equal(nextIndex(3, 'Home', 8), 0);
  assert.equal(nextIndex(3, 'End', 8), 7);
  assert.equal(nextIndex(3, 'a', 8), null);
  assert.equal(nextIndex(0, 'ArrowRight', 0), null);
});

test('drop resolution: only a clickable, unfinished country under the pointer is an answer', () => {
  const done = new Set(['ITA']);
  const base = { onMap: true, outside: new Set(['FRA', 'ITA', 'DEU']), isDone: (id) => done.has(id) };
  assert.deepEqual(resolveDrop({ ...base, id: 'FRA' }), { kind: 'answer', id: 'FRA' });
  assert.deepEqual(resolveDrop({ ...base, id: null }), { kind: 'free' });      // the ocean
  assert.deepEqual(resolveDrop({ ...base, id: 'ITA' }), { kind: 'free' });     // already coloured
  assert.deepEqual(resolveDrop({ ...base, id: 'JPN' }), { kind: 'free' });     // outside the region
  assert.deepEqual(resolveDrop({ ...base, id: 'FRA', onMap: false }), { kind: 'free' }); // dropped off the map
  assert.deepEqual(resolveDrop({ onMap: true, id: 'JPN' }), { kind: 'answer', id: 'JPN' }); // World: no region, nothing done
});

// A stand-in DOM for the tray's drag bookkeeping: a lost pointerup must never leave a ghost behind.
test('the tray removes every ghost when a drag ends any way, and when it is re-rendered mid-drag', async () => {
  const { createFlagTray } = await import('../js/ui/flag-tray.js');
  const listeners = {};
  const mk = () => ({
    children: [], dataset: {}, style: {}, classList: { s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); }, toggle() {} },
    attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, append(...c) { this.children.push(...c); },
    addEventListener(t, f) { (listeners[t] ??= []).push(f); }, setPointerCapture() {}, focus() {},
  });
  const ghosts = [];
  const el = { ...mk(), buttonsList: [], replaceChildren(...c) { this.buttonsList = c; },
    querySelectorAll(sel) { return sel === 'button.dragging' ? this.buttonsList.filter((b) => b.classList.s.has('dragging')) : sel === 'button[data-id]' ? this.buttonsList : []; },
    querySelector(sel) { const id = /data-id="([^"]+)"/.exec(sel)?.[1]; return this.buttonsList.find((b) => b.dataset.id === id) ?? null; } };
  const doc = {
    activeElement: null, body: { append: (g) => ghosts.push(g) }, defaultView: null,
    createElement: () => { const e = mk(); e.closest = () => e; return e; },
    querySelectorAll: (sel) => (sel === '.gp-tray-ghost' ? [...ghosts] : []),
    addEventListener() {},
  };
  // ghosts removed through their own .remove(): wire it up
  const track = (g) => { g.remove = () => { const i = ghosts.indexOf(g); if (i >= 0) ghosts.splice(i, 1); }; return g; };
  const origAppend = doc.body.append; doc.body.append = (g) => origAppend(track(g));
  globalThis.CSS = { escape: (s) => s };
  const tray = createFlagTray(doc, el, {});
  tray.render([{ id: 'AAA', url: 'a.svg' }, { id: 'BBB', url: 'b.svg' }]);
  const down = (id) => listeners.pointerdown.forEach((f) => f({ target: { closest: () => el.buttonsList.find((b) => b.dataset.id === id) }, button: 0, pointerId: 1, clientX: 0, clientY: 0 }));
  const move = (x) => listeners.pointermove.forEach((f) => f({ pointerId: 1, pointerType: 'mouse', buttons: 1, clientX: x, clientY: 0 }));
  down('AAA'); move(50);
  assert.equal(ghosts.length, 1);
  tray.render([{ id: 'BBB', url: 'b.svg' }]);       // re-rendered mid-drag
  assert.equal(ghosts.length, 0);
  down('BBB'); move(50);
  assert.equal(ghosts.length, 1);
  listeners.pointermove.forEach((f) => f({ pointerId: 1, pointerType: 'mouse', buttons: 0, clientX: 60, clientY: 0 })); // button released unseen
  assert.equal(ghosts.length, 0);
  down('BBB'); move(50); down('BBB'); move(50);      // a second press without the first one's pointerup
  assert.equal(ghosts.length, 1);
  listeners.lostpointercapture.forEach((f) => f());
  assert.equal(ghosts.length, 0);
  delete globalThis.CSS;
});
