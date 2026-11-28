// Touch input → viewport calls: one finger drags, two fingers pinch. Pointer Events, touch pointers only (input-mouse.js has the
// mouse and pen). No view maths here: it only calls gesture.js / viewport.js. A drag or pinch never ends in a click.

import * as vp from './viewport.js';
import { isDrag, pinchView } from './gesture.js';

export function initTouchInput(svg, view) {
  const size = () => view.size();
  const local = (e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const fingers = new Map(); // pointerId → [x, y] in element pixels
  let drag = null;           // { id, from, last, moved }: the single finger that may pan
  let gestured = false;      // this touch sequence was a drag or a pinch, so the click that follows is not an answer
  let suppressClick = false;

  svg.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    fingers.set(e.pointerId, local(e));
    if (fingers.size === 1) {
      gestured = false;
      suppressClick = false; // a new touch is a fresh start: the last gesture's click (if any) is long gone
      drag = { id: e.pointerId, from: local(e), last: local(e), moved: false };
    } else {
      gestured = true; // a second finger: a pinch, not a tap
      drag = null;
      svg.classList.add('dragging');
    }
  });

  svg.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' || !fingers.has(e.pointerId)) return;
    const prev = [...fingers.values()];
    const p = local(e);
    fingers.set(e.pointerId, p);
    if (fingers.size >= 2) {
      const next = [...fingers.values()];
      const result = pinchView(view.state, prev.slice(0, 2), next.slice(0, 2), ...size());
      if (result) view.set(result);
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (!isDrag(drag.from, p)) return;
      drag.moved = true;
      gestured = true;
      svg.classList.add('dragging');
    }
    view.set(vp.panByPx(view.state, p[0] - drag.last[0], p[1] - drag.last[1], ...size()));
    drag.last = p;
  });

  const lift = (e) => {
    if (e.pointerType !== 'touch' || !fingers.has(e.pointerId)) return;
    fingers.delete(e.pointerId);
    if (fingers.size === 1) {
      // One finger of a pinch is still down: it carries on as a drag from where it is (never a tap).
      const [id, at] = [...fingers.entries()][0];
      drag = { id, from: at, last: at, moved: true };
    } else if (fingers.size === 0) {
      drag = null;
      svg.classList.remove('dragging');
      if (gestured) {
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 50); // if no click follows, don't leave suppression armed
      }
    }
  };
  // On the window, not the svg: if the finger's target element is replaced or moved mid-touch the up event lands elsewhere, and a
  // stale finger would turn the next tap into a pinch.
  window.addEventListener('pointerup', lift, true);
  window.addEventListener('pointercancel', lift, true);

  // Capture phase, so nothing else sees the click that ends a gesture.
  svg.addEventListener('click', (e) => {
    if (suppressClick) {
      suppressClick = false;
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, true);
}
