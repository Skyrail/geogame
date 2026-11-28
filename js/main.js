import equalEarth from './map/projections/equal-earth.js';
import { renderMap, updateMicrostates, setCountryState, countryBox } from './map/render.js';
import * as vp from './map/viewport.js';
import { hitTest } from './map/hit-test.js';
import { initMouseInput } from './map/input-mouse.js';
import { flyTo } from './map/fly-to.js';
import { createFindCountry } from './modes/find-country.js';
import { mulberry32 } from './rng.js';
import { initGamePanel, formatKm } from './ui/game-panel.js';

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

// --- Find the country ---
const params = new URLSearchParams(location.search);
if (params.get('theme')) document.documentElement.dataset.theme = params.get('theme'); // see css/theme.css
const seedParam = params.get('seed');
const seed = seedParam !== null && seedParam !== '' && Number.isFinite(Number(seedParam)) ? Number(seedParam) : null;
const byId = new Map(countries.map((c) => [c.id, c]));
const panel = initGamePanel();
const FLASH_MS = 1000;
let game = null;
let cancelFly = () => {};
let debug = null;
const flashTimers = new Map(); // id → timeout, one per country

// A user pan/zoom cancels a running fly-to. input-mouse.js stays free of game knowledge.
const CANCEL_KEYS = new Set(['+', '=', '-', '0', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
svg.addEventListener('pointerdown', () => cancelFly());
svg.addEventListener('wheel', () => cancelFly(), { passive: true });
for (const id of ['zoom-in', 'zoom-out', 'zoom-reset']) document.getElementById(id).addEventListener('click', () => cancelFly());
window.addEventListener('keydown', (e) => { if (CANCEL_KEYS.has(e.key)) cancelFly(); });

function flash(id) {
  setCountryState(svg, id, 'wrong');
  clearTimeout(flashTimers.get(id));
  flashTimers.set(id, setTimeout(() => {
    flashTimers.delete(id);
    // Only clear our own red: the country may have turned green or red since.
    if (svg.querySelector(`.countries [data-id="${CSS.escape(id)}"]`)?.dataset.state === 'wrong') setCountryState(svg, id, null);
  }, FLASH_MS));
}

function showPrompt() {
  panel.setPrompt(game.current.name);
  panel.setTries(game.triesLeft, game.maxTries);
  panel.setHint(game.hint);
  panel.setStats(game.stats);
  debug?.refresh();
}

function showComplete() {
  panel.setStats(game.stats);
  panel.setPrompt('All done!');
  debug?.refresh();
}

function reveal(id) {
  const country = byId.get(id);
  setCountryState(svg, id, 'missed');
  panel.setMessage(`Here is ${country.name}`, 'reveal');
  panel.setStats(game.stats);
  cancelFly();
  cancelFly = flyTo(view, vp.fitBox(countryBox(country, equalEarth), ...view.size()));
  panel.showNext(onNext);
}

function onNext() {
  cancelFly(); // the player keeps their view: no camera move back
  game.next();
  panel.hideNext();
  panel.setMessage('');
  if (game.isComplete()) showComplete();
  else showPrompt();
}

function startGame() {
  cancelFly();
  for (const t of flashTimers.values()) clearTimeout(t);
  flashTimers.clear();
  for (const el of svg.querySelectorAll('[data-state]')) el.removeAttribute('data-state');
  view.set(vp.reset(...size()));
  game = createFindCountry(countries, { rng: seed === null ? Math.random : mulberry32(seed) });
  panel.hideNext();
  panel.setMessage('');
  showPrompt();
}

panel.onSkip(() => {
  if (!game) return;
  const r = game.skip();
  if (r.type === 'revealed') reveal(r.id);
});

svg.addEventListener('countryclick', (e) => {
  if (!game) return;
  const { id, lonLat } = e.detail;
  const r = game.click(id, lonLat);
  if (r.type === 'correct') {
    setCountryState(svg, id, 'correct');
    panel.setMessage(`✓ ${byId.get(id).name}`, 'correct');
    if (game.isComplete()) showComplete();
    else showPrompt();
  } else if (r.type === 'wrong') {
    flash(id);
    panel.setTries(r.triesLeft, game.maxTries);
    panel.setHint(r.hint);
    panel.setStats(game.stats);
    if (r.revealed) reveal(r.targetId);
    else panel.setMessage(formatKm(r.km), 'wrong');
  }
});

panel.showStart({ onPlay: startGame });

// ?debug: readout panel with a target-distance picker. Loaded lazily; normal play never fetches it.
if (new URLSearchParams(location.search).has('debug')) {
  const { initDebug } = await import('./debug.js');
  debug = initDebug({ svg, countries, view, microstateCount: microstates.length, seed, getTarget: () => game?.current ?? null });
}
