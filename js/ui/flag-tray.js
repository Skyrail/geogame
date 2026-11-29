// The Match the flags tray: the flags still to place, drag-and-drop with a ghost, tap or Enter to select. Plain DOM; the game and the
// map stay out of it. The shell (main.js) decides what a drop means (resolveDrop below) and re-renders the tray after every answer.

import { buildFlagImg } from './flag-img.js';

export const TAP_SLOP = 4; // px: a press that moves less than this is a tap (select), not a drag

// Press at `start`, release at `end` ({ x, y }): a tap?
export const isTap = (start, end) => Math.hypot(end.x - start.x, end.y - start.y) < TAP_SLOP;

// Keyboard in the tray: the index a key moves to (arrows and Home/End; wraps round), or null for any other key.
export function nextIndex(index, key, count) {
  if (!count) return null;
  if (key === 'ArrowRight' || key === 'ArrowDown') return (index + 1) % count;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (index - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

// What a drop means. `id`: the country under the pointer (null for the ocean or off the map), `onMap`: whether the pointer is over
// the map at all, `outside`: Set of ids that can't be answered in a regional game (or null), `isDone`: has this country been resolved?
// → { kind: 'answer', id } (the game decides right or wrong) or { kind: 'free' } (nothing happens; the flag stays in the tray).
export function resolveDrop({ id, onMap, outside = null, isDone = () => false }) {
  if (!onMap || !id) return { kind: 'free' };
  if (outside && !outside.has(id)) return { kind: 'free' }; // outside the region
  if (isDone(id)) return { kind: 'free' };                   // already green or red
  return { kind: 'answer', id };
}

// el: the tray's container. onSelect(id); onDrop(id, clientX, clientY) after a real drag; both are called by the shell's handlers.
export function createFlagTray(doc, el, { onSelect, onDrop, onDragOver, onDragEnd } = {}) {
  let items = [];
  let selected = null;
  let locked = false;
  let press = null; // { id, start, ghost, dragging, pointerId }

  const buttons = () => [...el.querySelectorAll('button[data-id]')];

  // Ends whatever drag is in progress and removes every ghost (a lost pointerup must never leave a flag hanging on the map).
  function endPress(button) {
    if (press?.dragging) onDragEnd?.();
    press?.ghost?.remove();
    for (const g of doc.querySelectorAll('.gp-tray-ghost')) g.remove();
    for (const b of el.querySelectorAll('button.dragging')) b.classList.remove('dragging');
    button?.classList.remove('dragging');
    el.classList.remove('gp-tray-dragging');
    press = null;
  }

  function render(next, selectedId = null) {
    if (press) endPress(); // a re-render replaces the button that holds the pointer: the drag can't finish, so end it now
    items = next;
    selected = selectedId;
    const had = doc.activeElement?.dataset?.id ?? null;
    el.replaceChildren(...items.map(({ id, url, left, max }, i) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = 'gp-tray-flag';
      b.dataset.id = id;
      b.setAttribute('aria-label', `Flag ${i + 1}`); // never the country's name
      b.setAttribute('aria-pressed', id === selected ? 'true' : 'false');
      const box = doc.createElement('span');
      box.className = 'gp-flag-box';
      box.append(buildFlagImg(doc, { url }));
      b.append(box);
      if (max > 1) { // the flag's own tries, as small squares under it (a 1-try game has nothing to count)
        const tries = doc.createElement('span');
        tries.className = 'gp-tray-tries';
        tries.setAttribute('aria-hidden', 'true');
        tries.dataset.left = String(left);
        for (let k = 0; k < max; k++) { const sq = doc.createElement('i'); if (k < left) sq.className = 'on'; tries.append(sq); }
        b.append(tries);
      }
      return b;
    }));
    if (had) el.querySelector(`button[data-id="${CSS.escape(had)}"]`)?.focus();
  }

  el.addEventListener('pointerdown', (e) => {
    const b = e.target.closest?.('button[data-id]');
    if (!b || locked || e.button > 0) return;
    if (press) endPress(); // a press that never saw its pointerup
    press = { id: b.dataset.id, start: { x: e.clientX, y: e.clientY }, ghost: null, dragging: false, pointerId: e.pointerId };
    b.setPointerCapture?.(e.pointerId);
  });

  el.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.pointerId) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) return endPress(el.querySelector(`button[data-id="${CSS.escape(press.id)}"]`)); // released where we saw nothing
    const here = { x: e.clientX, y: e.clientY };
    if (!press.dragging && !isTap(press.start, here)) {
      press.dragging = true;
      const item = items.find((i) => i.id === press.id);
      const ghost = buildFlagImg(doc, { url: item?.url ?? '', className: 'gp-tray-ghost' });
      doc.body.append(ghost);
      press.ghost = ghost;
      el.classList.add('gp-tray-dragging');
      el.querySelector(`button[data-id="${CSS.escape(press.id)}"]`)?.classList.add('dragging');
    }
    if (press.ghost) press.ghost.style.transform = `translate(${here.x}px, ${here.y}px) translate(-50%, -50%)`;
    if (press.dragging) onDragOver?.(here.x, here.y);
  });

  el.addEventListener('pointerup', (e) => {
    if (!press || e.pointerId !== press.pointerId) return;
    const { id, dragging } = press;
    press.finishing = true; // releasing the pointer drops its capture: that is not a lost capture
    const b = el.querySelector(`button[data-id="${CSS.escape(id)}"]`);
    endPress(b);
    if (dragging) onDrop?.(id, e.clientX, e.clientY);
    else onSelect?.(id);
  });

  // Belt and braces: capture lost, the window loses focus, or the pointer is released anywhere on the page.
  const abort = () => { if (press) endPress(el.querySelector(`button[data-id="${CSS.escape(press.id)}"]`)); };
  el.addEventListener('lostpointercapture', () => { if (press && !press.finishing) abort(); });
  doc.defaultView?.addEventListener('blur', abort);
  doc.addEventListener('pointerup', (e) => { if (press && e.pointerId === press.pointerId && !el.contains(e.target)) { const { id, dragging } = press; abort(); if (dragging) onDrop?.(id, e.clientX, e.clientY); } });
  el.addEventListener('pointercancel', () => { if (press) endPress(el.querySelector(`button[data-id="${CSS.escape(press.id)}"]`)); });

  // Esc cancels a drag in progress (the shell's own Esc handler, which pauses, must not also run).
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && press?.dragging) {
      e.stopPropagation();
      endPress(el.querySelector(`button[data-id="${CSS.escape(press.id)}"]`));
    }
  }, true);

  // Keyboard: arrows move between flags, Enter or Space selects (a keyboard "click" has detail 0; pointer taps are handled above).
  el.addEventListener('keydown', (e) => {
    const list = buttons();
    const i = list.indexOf(doc.activeElement);
    const to = nextIndex(i < 0 ? 0 : i, e.key, list.length);
    if (to !== null) { e.preventDefault(); e.stopPropagation(); list[to].focus(); }
    else if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); // not "Next", not an answer
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest?.('button[data-id]');
    if (b && !locked && e.detail === 0) onSelect?.(b.dataset.id);
  });

  return {
    render,
    setSelected(id) { selected = id; for (const b of buttons()) b.setAttribute('aria-pressed', b.dataset.id === id ? 'true' : 'false'); },
    lock(on) { locked = !!on; el.classList.toggle('locked', locked); },
    focusFirst() { (buttons().find((b) => b.getAttribute('aria-pressed') === 'true') ?? buttons()[0])?.focus(); },
    get ids() { return items.map((i) => i.id); },
  };
}
