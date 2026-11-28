// Mouse/keyboard input → viewport calls. No view maths here: it only calls viewport.js and hit-test.js.
// Mouse and pen only: touch (drag, pinch) is input-touch.js. Pointer Events throughout.

import * as vp from './viewport.js';
import { setCountryState } from './render.js';

const ZOOM_STEP = 1.5;

// True when a key press comes from somewhere the player is typing (the Name-the-country answer boxes): map keys must stay out of it.
export function isTypingTarget(el) {
  if (!el) return false;
  if (el.isContentEditable || el.getAttribute?.('contenteditable') === 'true' || el.getAttribute?.('contenteditable') === '') return true;
  return !!el.closest?.('input, select, textarea, [contenteditable=""], [contenteditable="true"]');
}

export function initMouseInput(svg, view, buttons = {}) {
  const pointerToMap = (e) => {
    const r = svg.getBoundingClientRect();
    return vp.clientToMap(view.state, ...size(), e.clientX - r.left, e.clientY - r.top);
  };
  const apply = (next) => view.set(next);
  const size = () => view.size();

  // --- buttons ---
  buttons.zoomIn?.addEventListener('click', () => apply(vp.zoomAtCentre(view.state, ZOOM_STEP, ...size())));
  buttons.zoomOut?.addEventListener('click', () => apply(vp.zoomAtCentre(view.state, 1 / ZOOM_STEP, ...size())));
  buttons.reset?.addEventListener('click', () => apply(vp.reset(...size())));

  // --- keys ---
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTypingTarget(e.target)) return;
    const pan = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
    if (pan) apply(vp.panByFraction(view.state, ...pan, ...size()));
    else if (e.key === '+' || e.key === '=') apply(vp.zoomAtCentre(view.state, ZOOM_STEP, ...size()));
    else if (e.key === '-') apply(vp.zoomAtCentre(view.state, 1 / ZOOM_STEP, ...size()));
    else if (e.key === '0') apply(vp.reset(...size()));
    else return;
    e.preventDefault();
  });

  // --- wheel: zoom towards the cursor. Trackpad pinch arrives as wheel + ctrlKey: same path. ---
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? size()[1] : 1; // lines / pages → pixels
    const factor = Math.exp(-e.deltaY * unit * 0.002);
    const anchor = pointerToMap(e);
    apply(vp.zoomAt(view.state, factor, anchor, ...size()));
  }, { passive: false });

  // --- drag: moving more than 4 px turns the gesture into a drag and suppresses the following click ---
  const DRAG_THRESHOLD = 4;
  let suppressClick = false;
  let drag = null; // { id, startX, startY, lastX, lastY, moved }
  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false };
  });
  svg.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) <= DRAG_THRESHOLD) return;
      drag.moved = true;
      // Capture only once it is a drag: capturing on pointerdown would retarget a plain tap's click to the <svg>,
      // and hit-testing needs the country element as the target.
      svg.setPointerCapture(e.pointerId);
      svg.classList.add('dragging');
    }
    apply(vp.panByPx(view.state, e.clientX - drag.lastX, e.clientY - drag.lastY, ...size()));
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.moved) suppressClick = true; // the click that follows pointerup belongs to the drag
    drag = null;
    svg.classList.remove('dragging');
    if (svg.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId);
    // If no click follows (pointerup outside the svg), don't leave suppression armed.
    setTimeout(() => { suppressClick = false; }, 0);
  };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);

  // Capture phase, so nothing else sees the click that ends a drag.
  svg.addEventListener('click', (e) => {
    if (suppressClick) {
      suppressClick = false;
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, true);

  // --- hover (never overwrite a non-hover state) ---
  let hovered = null;
  const stateOf = (id) => svg.querySelector(`.countries [data-id="${CSS.escape(id)}"]`)?.dataset.state ?? null;
  const clearHover = () => {
    if (hovered && stateOf(hovered) === 'hover') setCountryState(svg, hovered, null);
    hovered = null;
  };
  svg.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return; // a finger has no hover: the colour would stick after a tap
    const id = e.target.closest?.('.countries [data-id], .microstates [data-id]')?.dataset.id ?? null;
    if (id === hovered) return;
    clearHover();
    if (id && !stateOf(id)) {
      hovered = id;
      setCountryState(svg, id, 'hover');
    }
  });
  svg.addEventListener('pointerleave', clearHover);
}
