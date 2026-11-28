// Mouse/keyboard input → viewport calls. No view maths here: it only calls viewport.js and hit-test.js.
// Pointer Events throughout so touch can be added later without a rewrite.

import * as vp from './viewport.js';
import { setCountryState } from './render.js';

const ZOOM_STEP = 1.5;

export function initMouseInput(svg, view, buttons = {}) {
  const apply = (next) => view.set(next);
  const size = () => view.size();

  // --- buttons ---
  buttons.zoomIn?.addEventListener('click', () => apply(vp.zoomAtCentre(view.state, ZOOM_STEP, ...size())));
  buttons.zoomOut?.addEventListener('click', () => apply(vp.zoomAtCentre(view.state, 1 / ZOOM_STEP, ...size())));
  buttons.reset?.addEventListener('click', () => apply(vp.reset(...size())));

  // --- keys ---
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest?.('input, select, textarea')) return;
    const pan = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
    if (pan) apply(vp.panByFraction(view.state, ...pan, ...size()));
    else if (e.key === '+' || e.key === '=') apply(vp.zoomAtCentre(view.state, ZOOM_STEP, ...size()));
    else if (e.key === '-') apply(vp.zoomAtCentre(view.state, 1 / ZOOM_STEP, ...size()));
    else if (e.key === '0') apply(vp.reset(...size()));
    else return;
    e.preventDefault();
  });

  // --- hover (never overwrite a non-hover state) ---
  let hovered = null;
  const stateOf = (id) => svg.querySelector(`.countries [data-id="${CSS.escape(id)}"]`)?.dataset.state ?? null;
  const clearHover = () => {
    if (hovered && stateOf(hovered) === 'hover') setCountryState(svg, hovered, null);
    hovered = null;
  };
  svg.addEventListener('pointerover', (e) => {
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
