import equalEarth from './map/projections/equal-earth.js';
import { renderMap, updateMicrostates } from './map/render.js';
import * as vp from './map/viewport.js';
import { hitTest } from './map/hit-test.js';
import { initMouseInput } from './map/input-mouse.js';

const svg = document.getElementById('map');
const res = await fetch('data/countries.json');
if (!res.ok) throw new Error(`Failed to load countries.json: ${res.status}`);
const { countries, territories } = await res.json();
const { microstates } = renderMap(svg, countries, equalEarth, territories);

// View controller: owns the state, applies it to the SVG once per animation frame.
// Fall back to the window size if the SVG has not been laid out yet (clientHeight 0 → infinite units per px).
const size = () => [svg.clientWidth || window.innerWidth || 1, svg.clientHeight || window.innerHeight || 1];
let state = vp.reset(...size());
let frame = 0;
const viewListeners = [];

function applyView() {
  frame = 0;
  svg.setAttribute('viewBox', vp.viewBox(state, ...size()).join(' '));
  for (const fn of viewListeners) fn(state, ...size());
}

const view = {
  get state() { return state; },
  size,
  set(next) {
    state = next;
    if (!frame) frame = requestAnimationFrame(applyView); // coalesce events into one update per frame
  },
  onChange(fn) { viewListeners.push(fn); },
};

view.onChange((st, cw, ch) => updateMicrostates(svg, vp.unitsPerPx(st, cw, ch)));
window.addEventListener('resize', () => view.set(vp.normalise(state, ...size())));
applyView();

initMouseInput(svg, view, {
  zoomIn: document.getElementById('zoom-in'),
  zoomOut: document.getElementById('zoom-out'),
  reset: document.getElementById('zoom-reset'),
});

// A tap/click (not the end of a drag: input-mouse.js swallows those) becomes a 'countryclick'.
// An ocean click has id: null; a click outside the Equal Earth outline has lonLat: null.
svg.addEventListener('click', (e) => {
  const detail = hitTest(e, svg, view.state, equalEarth);
  svg.dispatchEvent(new CustomEvent('countryclick', { detail }));
});

// ?debug: readout panel with a target-distance picker. Loaded lazily; normal play never fetches it.
if (new URLSearchParams(location.search).has('debug')) {
  const { initDebug } = await import('./debug.js');
  initDebug({ svg, countries, view, microstateCount: microstates.length });
}
