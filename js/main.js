import equalEarth from './map/projections/equal-earth.js';
import { renderMap } from './map/render.js';
import * as vp from './map/viewport.js';
import { initMouseInput } from './map/input-mouse.js';

const svg = document.getElementById('map');
const res = await fetch('data/countries.json');
if (!res.ok) throw new Error(`Failed to load countries.json: ${res.status}`);
const { countries, territories } = await res.json();
renderMap(svg, countries, equalEarth, territories);

// View controller: owns the state, applies it to the SVG once per animation frame.
const size = () => [svg.clientWidth, svg.clientHeight];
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

window.addEventListener('resize', () => view.set(vp.normalise(state, ...size())));
applyView();

initMouseInput(svg, view, {
  zoomIn: document.getElementById('zoom-in'),
  zoomOut: document.getElementById('zoom-out'),
  reset: document.getElementById('zoom-reset'),
});
