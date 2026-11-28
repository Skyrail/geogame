import equalEarth from './map/projections/equal-earth.js';
import { renderMap, updateMicrostates, setCountryState, setCountryHighlight, setOutsideRegion, countryBox } from './map/render.js';
import * as vp from './map/viewport.js';
import { hitTest } from './map/hit-test.js';
import { initMouseInput, isTypingTarget } from './map/input-mouse.js';
import { flyTo } from './map/fly-to.js';
import { createFindCountry, restoreFindCountry } from './modes/find-country.js';
import { mulberry32 } from './rng.js';
import { createTimer } from './timer.js';
import { loadGame, saveGame, clearGame, loadPrefs, savePrefs } from './store.js';
import { normaliseSettings, describeSettings } from './settings.js';
import { regionOptions, countriesInRegion, hasMixedSubregions } from './regions.js';
import { regionFrame } from './map/region-view.js';
import { initGamePanel, formatKm, formatStats } from './ui/game-panel.js';
import { initEndPanel } from './ui/end-panel.js';
import { initPauseMenu } from './ui/pause-menu.js';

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
const endPanel = initEndPanel();
const pauseMenu = initPauseMenu({
  onPause: pause,
  onResume: resume,
  onSave() { persist(); resume(); panel.setMessage('Game saved'); },
  onSaveExit() { persist(); pauseMenu.close(); exitToStart(); },
  onExit() { clearGame(); pauseMenu.close(); exitToStart(); },
  onEnd() { pauseMenu.close(); if (game?.endEarly().type === 'ended') showEnd(); },
});
const FLASH_MS = 1000;
const SAVE_EVERY_MS = 10000; // of running time
let game = null;
let gameSeed = null;   // the seed this game was shuffled with (null = random)
let prefs = loadPrefs();                // the options last chosen on the start card (apply to the next new game)
let settings = normaliseSettings(null); // the current game's own settings: copied from prefs at start, or from its save
let pool = countries;      // the countries this game is played over (the region's, or all)
let outsideIds = null;     // Set of ids that can be clicked in a regional game; null = everything (World)
let homeBox = null;        // the region's camera frame (map units), or null for the whole world
let timer = createTimer();
let savedAtElapsed = 0;
let cancelFly = () => {};
let debug = null;
const flashTimers = new Map(); // id → timeout, one per country

// A user pan/zoom cancels a running fly-to. input-mouse.js stays free of game knowledge.
const CANCEL_KEYS = new Set(['+', '=', '-', '0', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
svg.addEventListener('pointerdown', () => cancelFly());
svg.addEventListener('wheel', () => cancelFly(), { passive: true });
for (const id of ['zoom-in', 'zoom-out', 'zoom-reset']) document.getElementById(id).addEventListener('click', () => cancelFly());
window.addEventListener('keydown', (e) => { if (CANCEL_KEYS.has(e.key) && !isTypingTarget(e.target)) cancelFly(); });

const gameLive = () => !!game && (game.phase === 'asking' || game.phase === 'revealed');

// The timer runs only while answering, with the page visible and focused and no overlay open.
// Also keeps the pause button in step: shown while a game is live and the start card is closed.
function syncTimer() {
  pauseMenu.setAvailable(gameLive() && !panel.overlayOpen);
  const run = !!game && game.phase === 'asking' && document.visibilityState === 'visible'
    && document.hasFocus() && !panel.overlayOpen && !pauseMenu.isOpen;
  if (run) timer.start();
  else timer.pause();
  panel.setTime(timer.elapsed());
  panel.setPaused(!run);
  debug?.refresh();
}

function pause() {
  if (!gameLive() || pauseMenu.isOpen || panel.overlayOpen) return;
  cancelFly();
  pauseMenu.open(formatStats(game.stats, settings.timer ? timer.elapsed() : undefined));
  syncTimer();
  persist();
}

function resume() {
  pauseMenu.close();
  syncTimer();
  document.getElementById('pause-btn').focus();
}

// Esc opens the pause menu, and closes it again.
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (pauseMenu.isOpen) resume();
  else pause();
});

function persist() {
  if (!game || game.isComplete()) return;
  savedAtElapsed = timer.elapsed();
  saveGame({ seed: gameSeed, settings, elapsedMs: savedAtElapsed, game: game.toJSON() });
}

// Display tick, plus a save every 10 s of running time.
setInterval(() => {
  if (!timer.running) return;
  panel.setTime(timer.elapsed());
  if (timer.elapsed() - savedAtElapsed >= SAVE_EVERY_MS) persist();
}, 250);

document.addEventListener('visibilitychange', () => {
  syncTimer();
  if (document.visibilityState === 'hidden') persist();
});
window.addEventListener('focus', syncTimer);
window.addEventListener('blur', syncTimer);
window.addEventListener('pagehide', persist);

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
  panel.setStats(game.stats, timer.elapsed());
  debug?.refresh();
}

// Fits a box into the part of the map not covered by the end panel.
function fitVisible(box) {
  const [cw, ch] = size();
  const pw = Math.min(endPanel.width, cw - 1);
  const st = vp.fitBox(box, cw - pw, ch);
  return vp.normalise({ ...st, cx: st.cx + (pw / 2) * vp.unitsPerPx(st, cw, ch) }, cw, ch);
}

function showEnd() {
  timer.pause();
  syncTimer();
  clearGame();
  panel.hide();
  const names = (outcome) => game.results.filter((r) => r.outcome === outcome).map(({ id }) => ({ id, name: byId.get(id).name }));
  endPanel.showEnd(
    {
      stats: game.stats, timeMs: timer.elapsed(), endedEarly: game.endedEarly, missed: names('missed'), unreached: names('unreached'),
      settingsLine: describeSettings(settings, pool.length, countries.length), showTime: settings.timer,
    },
    {
      onSelect(id) {
        setCountryHighlight(svg, id);
        cancelFly();
        cancelFly = flyTo(view, fitVisible(countryBox(byId.get(id), equalEarth)));
      },
      onPlayAgain: exitToStart,
    },
  );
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

// The game's home view: the region's frame, or the whole world. (The manual reset control always goes to the whole world.)
const homeView = () => (homeBox ? vp.fitBox(homeBox, ...size()) : vp.reset(...size()));

// Sets up the region for a game that is starting or continuing: its countries, the grey-out, the home frame and the camera.
// `extraIds` are countries that must stay playable even if the region table has changed since (the saved game's own order).
function applyRegion(region, extraIds = []) {
  pool = countriesInRegion(countries, region);
  homeBox = regionFrame(pool, region, equalEarth);
  if (region === null || pool === countries) {
    outsideIds = null;
    setOutsideRegion(svg, null);
  } else {
    outsideIds = new Set([...pool.map((c) => c.id), ...extraIds]);
    setOutsideRegion(svg, outsideIds);
  }
  view.set(homeView());
}

// Animates the camera back to the home view.
function flyToDefaultView() {
  cancelFly();
  cancelFly = flyTo(view, homeView());
}

function onNext() {
  game.next();
  panel.hideNext();
  panel.setMessage('');
  if (game.isComplete()) return showEnd();
  flyToDefaultView(); // back out from the revealed country
  showPrompt();
  persist();
  syncTimer();
}

// Clears colours, highlight, flashes and the end panel, and resets the camera.
function resetBoard() {
  cancelFly();
  for (const t of flashTimers.values()) clearTimeout(t);
  flashTimers.clear();
  for (const el of svg.querySelectorAll('[data-state]')) el.removeAttribute('data-state');
  setCountryHighlight(svg, null);
  setOutsideRegion(svg, null);
  outsideIds = null;
  pool = countries;
  homeBox = null;
  endPanel.hideEnd();
  view.set(vp.reset(...size()));
  panel.hideNext();
  panel.setMessage('');
}

// Back to the start card (Continue / New game if there's a save, else Play). No game is live until one is picked.
function exitToStart() {
  resetBoard();
  game = null;
  timer = createTimer();
  panel.hide();
  showStartCard();
  syncTimer();
}

function newGame() {
  clearGame();
  resetBoard();
  gameSeed = seed;
  settings = { ...prefs };
  applyRegion(settings.region);
  game = createFindCountry(pool, {
    rng: seed === null ? Math.random : mulberry32(seed), maxTries: settings.maxTries, limit: settings.count,
    hints: hasMixedSubregions(countries, settings.region),
  });
  panel.setTimerVisible(settings.timer);
  timer = createTimer();
  showPrompt();
  persist();
  syncTimer();
}

function continueGame(restored, saved) {
  resetBoard();
  game = restored;
  gameSeed = saved.seed ?? null;
  settings = normaliseSettings(saved.settings); // {} (an M4 save) continues with the defaults; no region = World
  applyRegion(settings.region, saved.game.order);
  panel.setTimerVisible(settings.timer);
  timer = createTimer({ elapsed: saved.elapsedMs });
  savedAtElapsed = saved.elapsedMs;
  for (const { id, outcome } of game.results) setCountryState(svg, id, outcome === 'found' ? 'correct' : 'missed');
  showPrompt();
  if (game.phase === 'revealed') {
    panel.setMessage(`Here is ${game.current.name}`, 'reveal'); // no fly: the camera starts at the home view
    panel.showNext(onNext);
  }
  syncTimer();
}

panel.onSkip(() => {
  if (!game) return;
  const r = game.skip();
  if (r.type !== 'revealed') return;
  reveal(r.id);
  persist();
  syncTimer();
});


svg.addEventListener('countryclick', (e) => {
  if (!game) return;
  const { id, lonLat } = e.detail;
  if (id && outsideIds && !outsideIds.has(id)) return; // outside the region: no try cost, no message
  const r = game.click(id, lonLat);
  if (r.type === 'correct') {
    setCountryState(svg, id, 'correct');
    panel.setMessage(`✓ ${byId.get(id).name}`, 'correct');
    if (game.isComplete()) return showEnd();
    flyToDefaultView();
    showPrompt();
  } else if (r.type === 'wrong') {
    flash(id);
    panel.setTries(r.triesLeft, game.maxTries);
    panel.setHint(r.hint);
    panel.setStats(game.stats);
    if (r.revealed) reveal(r.targetId);
    else panel.setMessage(formatKm(r.km), 'wrong');
  } else {
    return; // ignored clicks aren't saved
  }
  persist();
  syncTimer();
});

// Start card: Continue / New game when there's a save that still fits the country data, else Play.
function showStartCard() {
  const saved = loadGame();
  const savedSettings = normaliseSettings(saved?.settings);
  const restored = saved && restoreFindCountry(countries, saved.game, { maxTries: savedSettings.maxTries, hints: hasMixedSubregions(countries, savedSettings.region) });
  // The Options on the card are the prefs: they apply to Play / New game, never to a saved game.
  const common = {
    settings: prefs,
    totalCountries: countries.length,
    regionOptions: regionOptions(countries),
    onSettingsChange(s) { prefs = s; savePrefs(s); },
  };
  if (restored) {
    panel.showStart({
      ...common,
      saved: { ...restored.stats, elapsedMs: saved.elapsedMs, timer: savedSettings.timer },
      onContinue: () => continueGame(restored, saved),
      onNewGame: newGame,
    });
  } else {
    if (saved) clearGame();
    panel.showStart({ ...common, onPlay: newGame });
  }
}
showStartCard();

// ?debug: readout panel with a target-distance picker. Loaded lazily; normal play never fetches it.
if (new URLSearchParams(location.search).has('debug')) {
  const { initDebug } = await import('./debug.js');
  debug = initDebug({ svg, countries, view, microstateCount: microstates.length, seed, getTarget: () => game?.current ?? null, getTimer: () => timer, getSettings: () => (game ? describeSettings(settings, pool.length, countries.length) : null), onClearSave: clearGame });
}
