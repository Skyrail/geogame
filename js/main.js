import { buildProjection } from './map/projections/index.js';
import { countryIdAt, renderMap, updateMicrostates, updateCapitalMarkers, updateWorldCopies, updateStrokeScale, setCapitalMarker, setCapitalMarkers, setCountryState, countryState, setCountryHighlight, setCountryTarget, setOutsideRegion, setFlagPins, updateFlagPins, setDropTarget, setRegionInside, countryBox, snapshotBoard, restoreBoard } from './map/render.js';
import { renderLabels, updateLabels, setLabelsActive, setLabelsOutside, setGuessLabels } from './map/labels.js';
import * as vp from './map/viewport.js';
import { hitTest, clientToLonLat } from './map/hit-test.js';
import { initMouseInput, isTypingTarget } from './map/input-mouse.js';
import { initTouchInput } from './map/input-touch.js';
import { flyTo } from './map/fly-to.js';
import { terrainBase, terrainSettings } from './map/terrain.js';
import { createTerrainLayer } from './map/terrain-layer.js';
import { createFindCountry, restoreFindCountry } from './modes/find-country.js';
import { createNameCountry, restoreNameCountry } from './modes/name-country.js';
import { createFlagPick, restoreFlagPick } from './modes/flag-pick.js';
import { createFlagMatch, restoreFlagMatch, TRAY_SIZE, TRAY_SIZE_PHONE } from './modes/flag-match.js';
import { resolveDrop } from './ui/flag-tray.js';
import { flagUrl } from './flags.js';
import { mulberry32 } from './rng.js';
import { createTimer } from './timer.js';
import { createCountdown } from './countdown.js';
import { isNarrow, isShort, coverInset, dockCover } from './layout.js';
import { initTheme } from './theme.js';
import { loadGame, saveGame, clearGame, loadPrefs, savePrefs, loadMapPrefs, saveMapPrefs, loadThemePref, saveThemePref, loadStats, saveStats, clearStats, loadExplorePrefs, saveExplorePrefs, readExportParts, applyImport } from './store.js';
import { buildExport, exportFileName, parseImport, mergeStats, describeImport, describeGame } from './transfer.js';
import { downloadText } from './ui/download.js';
import { bestKey, recordGame, formatBest, weakest, hasAnyStats } from './stats.js';
import { normaliseSettings, describeSettings, FLAG_MODES, LABEL_MODES, CAPITAL_MODES, hasCountdown, isAnyOrder, topicOf, topicModes, modeInfo, kindTag } from './settings.js';
import { capitalName, capitalLonLat, capitalEntries, CAPITAL_ALT_NAMES } from './capitals.js';
import { regionOptions, countriesInRegion, restorePool, hasMixedSubregions, regionLabel } from './regions.js';
import { regionFrame } from './map/region-view.js';
import { decodeMap, mapFile } from './map/data.js';
import { normaliseMapPrefs } from './map-prefs.js';
import { initMapMenu } from './ui/map-menu.js';
import { initTopicOverlay } from './ui/topic-overlay.js';
import { initSetupDock } from './ui/setup-dock.js';
import { initExploreDock } from './ui/explore-dock.js';
import { exploreCard } from './explore.js';
import { regionPreviewLabel, savedStripText } from './setup-rows.js';
import { initGamePanel, formatStats, formatAnswer, formatTried, formatAmbiguous, MSG_UNKNOWN, MSG_UNKNOWN_CAPITAL, MSG_ALREADY } from './ui/game-panel.js';
import { preloadFlags } from './ui/flag-img.js';
import { initEndPanel } from './ui/end-panel.js';
import { initStatsPanel } from './ui/stats-panel.js';
import { reviewIds, isShaky } from './modes/round.js';
import { initPauseMenu } from './ui/pause-menu.js';

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to load ${path}: ${res.status}`);
  return res.json();
}

const svg = document.getElementById('map');
// Data URLs resolve against this module, not the page, so they follow the code into a build's versioned folder (M16).
const [{ countries, territories }, { capitals }] = await Promise.all([loadJson(new URL(`../data/${mapFile({ coarse: !!globalThis.matchMedia?.('(pointer: coarse)').matches, param: new URLSearchParams(location.search).get('map') })}`, import.meta.url)).then(decodeMap), loadJson(new URL('../data/capitals.json', import.meta.url))]); // capitals: { [countryId]: { name, lonLat, also } }
// The active projection: the player's choice from the prefs (Winkel Tripel, centred on Greenwich, unless chosen otherwise), turned to a
// centre. ?projection=mercator&centre=JPN override the choice for this page load only (they are not saved).
// Everything below reads `projection`; changing the choice calls rebuildMap().
const startParams = new URLSearchParams(location.search);
let mapChoice = normaliseMapPrefs({
  ...loadMapPrefs(),
  ...(startParams.has('projection') ? { projection: startParams.get('projection') } : {}),
  ...(startParams.has('centre') ? { centre: startParams.get('centre') } : {}),
});
const projectionFor = (choice) => buildProjection(choice.projection, choice.centre);
let projection = projectionFor(mapChoice);
vp.setWorld(projection);
let { microstates } = renderMap(svg, countries, projection, territories);
renderLabels(svg, countries, projection);
// The terrain background (an experiment, a map pref): a tile pyramid of relief for this projection and centre, drawn on a canvas behind
// the outlines (see map/terrain-layer.js), or none. The quality level caps how fine the tiles get and at what pixel ratio they are drawn.
const terrainLayer = createTerrainLayer(document.getElementById('terrain-canvas'));
function syncTerrain() {
  svg.classList.toggle('terrain', !!mapChoice.terrain);
  const [W, H] = vp.worldSize(projection);
  terrainLayer.set(mapChoice.terrain ? { base: terrainBase(mapChoice.projection, mapChoice.centre), W, H, ...terrainSettings(mapChoice.terrain, mapChoice.projection) } : null);
  terrainLayer.draw(vp.viewBox(state, ...size()), ...size());
}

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

// Everything that depends only on the zoom (stroke width, microstate rings, capital dots, flag pins, label sizes and layout) is redone
// when the scale changes, not on every frame: a pan leaves it alone, and while a pinch or wheel zoom runs a change under SCALE_STEP is
// skipped (each one restyles hundreds of elements and re-runs the label layout, the main cost on a phone). Once the view has been
// still for SETTLE_MS the exact scale is applied. `appliedUpp = 0` makes the next view change apply it (after the map is rebuilt).
const SCALE_STEP = 0.06, SETTLE_MS = 150;
let appliedUpp = 0, scaleSettle = 0;
function applyScale(upp, exact = false) {
  if (upp === appliedUpp || (!exact && appliedUpp && Math.abs(upp / appliedUpp - 1) < SCALE_STEP)) return;
  appliedUpp = upp;
  updateStrokeScale(svg, upp, { exact: true });
  updateMicrostates(svg, upp);
  updateCapitalMarkers(svg, upp);
  updateFlagPins(svg, upp);
  updateLabels(svg, upp);
}
view.onChange((st, cw, ch) => {
  const upp = vp.unitsPerPx(st, cw, ch);
  applyScale(upp);
  clearTimeout(scaleSettle);
  scaleSettle = setTimeout(() => applyScale(vp.unitsPerPx(state, ...size()), true), SETTLE_MS);
  updateWorldCopies(svg, vp.viewBox(st, cw, ch));
  terrainLayer.draw(vp.viewBox(st, cw, ch), cw, ch);
});
window.addEventListener('resize', () => view.set(vp.normalise(state, ...size())));
applyView();
syncTerrain();

initMouseInput(svg, view, {
  zoomIn: document.getElementById('zoom-in'),
  zoomOut: document.getElementById('zoom-out'),
  reset: document.getElementById('zoom-reset'),
});

initTouchInput(svg, view);

// A tap/click (not the end of a drag: input-mouse.js swallows those) becomes a 'countryclick'.
// An ocean click has id: null; a click outside the projection's outline has lonLat: null.
svg.addEventListener('click', (e) => {
  const detail = hitTest(e, svg, view.state, projection);
  svg.dispatchEvent(new CustomEvent('countryclick', { detail }));
});

// --- The game (Find the country, Name the country, Name the flag, or Pick the flag) ---
const params = new URLSearchParams(location.search);
const themeCtl = initTheme({ choice: loadThemePref(), forced: params.get('theme'), onChange: saveThemePref }); // see css/theme.css
const seedParam = params.get('seed');
const seed = seedParam !== null && seedParam !== '' && Number.isFinite(Number(seedParam)) ? Number(seedParam) : null;
const byId = new Map(countries.map((c) => [c.id, c]));
const panel = initGamePanel();
const topicOverlay = initTopicOverlay();
const setupDock = initSetupDock();
const exploreDock = initExploreDock();
const startOpen = () => topicOverlay.isOpen || setupDock.isOpen || exploreDock.isOpen; // the start flow (topics, then the dock) is up: no game is running
const endPanel = initEndPanel();

// How each mode creates and restores a game. `pool` is the region's countries; Name and Pick the flag also match, list and
// pick from all countries. Name the flag is Find's game: the question is a flag and the player clicks the labelled map.
const gameMode = (create, restore, opts) => ({
  create: (pool, s, rng, only = null) => create(pool, { ...opts(s), rng, limit: only ? null : s.count, only }),
  restore: (data, s) => restore(restorePool(countries, s.region, data?.order), data, opts(s)), // the region's pool, as a new game has
});
const findMode = gameMode(createFindCountry, restoreFindCountry, (s) => ({ maxTries: s.maxTries, hints: hasMixedSubregions(countries, s.region) }));
const namedOpts = (s) => ({ maxTries: s.maxTries, level: s.level, all: countries });
// Name the capital is Name's game with the capitals as the answers: every country's accepted capital names are matched and listed.
const capitalList = capitalEntries(capitals, countries);
const capitalOpts = (s) => ({ ...namedOpts(s), answer: { nameOf: (c) => capitalName(capitals, c.id), list: capitalList, table: CAPITAL_ALT_NAMES } });
const MODES = {
  find: findMode,
  name: gameMode(createNameCountry, restoreNameCountry, (s) => ({ ...namedOpts(s), anyOrder: isAnyOrder(s) })),
  'flag-name': findMode,
  'capital-find': findMode,
  'capital-name': gameMode(createNameCountry, restoreNameCountry, capitalOpts),
  'flag-pick': gameMode(createFlagPick, restoreFlagPick, namedOpts),
  'flag-match': gameMode(createFlagMatch, restoreFlagMatch, (s) => ({ maxTries: s.maxTries, hints: hasMixedSubregions(countries, s.region) })),
};
// Games played by clicking the map: Find, Name the flag (whose map carries country-name labels) and Find the capital.
const isClickGame = () => ['find', 'flag-name', 'capital-find'].includes(settings.mode);
// Match the flags: a tray of flags put on the map by dragging, or by selecting a flag and then clicking.
const isMatch = () => settings.mode === 'flag-match';
// Name the country with "You pick": the player selects each country on the map, then names it (M21).
const anyOrderGame = () => isAnyOrder(settings);
const isCapitalMode = () => CAPITAL_MODES.includes(settings.mode);
// What a country is called as an answer in `mode`: its capital in the capital modes, else its name.
const answerName = (id, mode = settings.mode) => (CAPITAL_MODES.includes(mode) ? capitalName(capitals, id) : byId.get(id).name);
// A flag beside the answer: the flag modes always show it; Find and Name follow the game's own setting.
const showFlagNow = () => settings.showFlags || FLAG_MODES.includes(settings.mode);
// Shows the message for an answer ('correct' | 'wrong' | 'reveal') about country `id` (null: a Find click that missed every country).
function say(type, id, km, timedOut = false) {
  const c = id ? byId.get(id) : null;
  if (c && settings.mode === 'capital-name') { // the capital is the answer: "✓ Nairobi", "That's Lima, the capital of Peru, 1,240 km away"
    const a = formatAnswer({ type, km }, { name: capitalName(capitals, id), capitalOf: c.name, flagName: c.name, flagUrl: flagUrl(c), showFlag: showFlagNow(), timedOut });
    return panel.setMessage(a.text, a.kind, a.flag);
  }
  const a = formatAnswer({ type, km }, { name: c?.name ?? null, flagUrl: c ? flagUrl(c) : null, showFlag: showFlagNow(), find: isClickGame() || isMatch(), capital: settings.mode === 'capital-find', timedOut });
  panel.setMessage(a.text, a.kind, a.flag);
}
// A capital game shows the capital's dot for the country just answered: green after a correct answer (until the next answer
// replaces it), red after a reveal (until Next). The dot is never drawn for the country being asked.
function showCapitalDot(id, state) {
  if (isCapitalMode()) setCapitalMarker(svg, capitalLonLat(capitals, id), state);
}
// Starts loading the current and next flags, so there is no blank flash between questions.
function preloadUpcoming() {
  const { order, index } = game.toJSON();
  preloadFlags([order[index], order[index + 1]].filter(Boolean).map((id) => flagUrl(byId.get(id))));
}
// Clears the stats key only (the saved game and prefs stay) and brings an open start card up to date.
function resetStats() {
  clearStats();
  stats = loadStats();
  refreshStart();
  return stats;
}
// Downloads the player's data as JSON, read from storage now (a live game is saved there on every answer).
function exportData(kind) {
  const now = new Date();
  downloadText(exportFileName(kind, now), JSON.stringify(buildExport(readExportParts(), kind, now), null, 2));
}
// Import: the file is parsed and checked into `pendingImport` (the summary card shows it), and applied whole parts at a time.
// A game is only accepted if Continue could restore it: the same restore code, run as a dry run.
let pendingImport = null;
let importedSomething = false; // the start card is stale: rebuild it when the Stats panel closes
const canRestoreSave = (save) => {
  const s = normaliseSettings(save.settings);
  return MODES[s.mode].restore(save.game, s) != null;
};
function prepareImport(text) {
  pendingImport = null;
  const r = parseImport(text, { canRestore: canRestoreSave });
  if (!r.ok) return { ok: false, error: r.error };
  pendingImport = r;
  const here = loadGame();
  return {
    ok: true, lines: describeImport(r.parts), left: r.left, exportedAt: r.exportedAt,
    statsConflict: !!r.parts.stats && hasAnyStats(stats),
    game: r.parts.game ? { file: describeGame(r.parts.game), here: here ? describeGame(here) : null } : null,
  };
}
function applyImportChoices({ stats: statsChoice, game: gameChoice }) {
  const r = pendingImport;
  pendingImport = null;
  if (!r) return { ok: false, error: "Couldn't import that file" };
  const { parts } = r;
  const newStats = parts.stats ? (statsChoice === 'merge' ? mergeStats(stats, parts.stats) : parts.stats) : null;
  const newGame = parts.game && gameChoice !== 'keep' ? parts.game : null;
  if (!applyImport({ game: newGame, settings: parts.prefs?.settings ?? null, map: parts.prefs?.map ?? null, theme: parts.prefs?.theme ?? null, explore: parts.prefs?.explore ?? null, stats: newStats })) {
    return { ok: false, error: "Couldn't save that: the browser refused to store it" };
  }
  stats = loadStats();
  prefs = loadPrefs();
  if (parts.prefs?.map) applyMapChoice(parts.prefs.map);
  if (parts.prefs?.theme) themeCtl.refresh(parts.prefs.theme);
  if (parts.prefs?.explore) explorePrefs = loadExplorePrefs();
  importedSomething = true;
  const did = [newStats && (statsChoice === 'merge' ? 'stats (merged)' : 'stats'), parts.prefs && 'settings', newGame && 'saved game'].filter(Boolean);
  return { ok: true, message: did.length ? `Imported: ${did.join(', ')}` : 'Nothing imported: your saved game was kept', stats, hasSavedGame: loadGame() !== null };
}
const statsPanel = initStatsPanel({
  onClose() {
    if (importedSomething) { importedSomething = false; showStartCard(); } // Continue, Best line, Practise and the options follow the import
    topicOverlay.focusStats();
  },
  onThemeAuto: () => themeCtl.set('auto'), onReset: resetStats, onExport: exportData, onPrepareImport: prepareImport, onApplyImport: applyImportChoices,
});
const pauseMenu = initPauseMenu({
  onPause: pause,
  onResume: resume,
  onSave() { persist(); resume(); panel.setMessage('Game saved'); },
  onSaveExit() { persist(); pauseMenu.close(); exitToStart(); },
  onExit() { clearGame(); pauseMenu.close(); exitToStart(); },
  onEnd() { pauseMenu.close(); if (game?.endEarly().type === 'ended') showEnd(); },
});
// The globe button's popover is the only place the projection and centre are chosen. Opening the popover pauses the timer, like the pause menu.
function applyMapChoice(next) {
  const choice = normaliseMapPrefs(next);
  mapMenu.set(choice);
  if (choice.projection === mapChoice.projection && choice.centre === mapChoice.centre && choice.terrain === mapChoice.terrain) return;
  const redraw = choice.projection !== mapChoice.projection || choice.centre !== mapChoice.centre;
  mapChoice = choice;
  saveMapPrefs(choice);
  if (redraw) rebuildMap(projectionFor(choice)); // (rebuildMap applies the terrain too)
  else syncTerrain();
}
const mapMenu = initMapMenu({ onChange: applyMapChoice, onOpen: () => { cancelFly(); syncTimer(); }, onClose: () => syncTimer() });
mapMenu.set(mapChoice);
const FLASH_MS = 1000;
const SAVE_EVERY_MS = 10000; // of running time
let game = null;
let gameKind = 'game'; // 'game', 'review' (a round of the countries missed or shaky in the game before) or 'practice' (the weakest on record)
let reviewRound = null; // a review's number: 1 for the first, 2 for a review of that review, …
let gameSeed = null;   // the seed this game was shuffled with (null = random)
let stats = loadStats();                // bests, history and the per-country record (written when a game ends)
let prefs = loadPrefs();                // the options last chosen on the start card (apply to the next new game)
let settings = normaliseSettings(null); // the current game's own settings: copied from prefs at start, or from its save
let pool = countries;      // the countries this game is played over (the region's, or all)
let outsideIds = null;     // Set of ids that can be clicked in a regional game; null = everything (World)
let homeBox = null;        // the region's camera frame (map units), or null for the whole world
let timer = createTimer();
let countdown = createCountdown({ total: 0 }); // the current country's time limit (Time per country); a total of 0 is Off
let countdownId = null;                        // the country the countdown is for: a new one resets it
let savedAtElapsed = 0;
let cancelFly = () => {};
let debug = null;
const flashTimers = new Map(); // id → { before, timer }, one per country

// Animates the camera to `target`, replacing any fly-to still running.
function fly(target) {
  cancelFly();
  cancelFly = flyTo(view, target);
}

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
  pauseMenu.setAvailable(gameLive() && !startOpen());
  const run = !!game && game.phase === 'asking' && document.visibilityState === 'visible'
    && document.hasFocus() && !startOpen() && !pauseMenu.isOpen && !mapMenu.isOpen;
  // The countdown follows the same rule, one country at a time: a new question gets a full one.
  if (game?.phase === 'asking' && game.current && game.current.id !== countdownId) {
    countdownId = game.current.id;
    countdown = createCountdown({ total: settings.countdown * 1000 });
  }
  if (run) { timer.start(); countdown.start(); }
  else { timer.pause(); countdown.pause(); }
  panel.setTime(timer.elapsed());
  panel.setPaused(!run);
  showCountdown();
  debug?.refresh();
}

// The bar and seconds: only while a timed country is being asked, never after the answer.
const timedAsking = () => !!game && game.phase === 'asking' && !isMatch() && settings.countdown > 0 && countdownId === game.current.id;
function showCountdown() {
  panel.setCountdown(timedAsking() ? { remainingMs: countdown.remaining(), totalMs: countdown.total } : null);
}

// The time ran out: the country is revealed as missed, as after the last wrong try. (Whatever was typed or half-typed is ignored:
// the answer controls lock with the reveal.)
function onCountdownExpired() {
  if (!timedAsking() || !countdown.expired) return;
  const r = game.timeout();
  if (r.type === 'revealed') revealAndSave(r.id, true);
}

function pause() {
  if (!gameLive() || pauseMenu.isOpen || startOpen()) return;
  mapMenu.close({ focus: false });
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
  // The time left for the current country, only if the countdown is for it (just after an answer it is still the last one's).
  const countdownMs = timedAsking() ? countdown.remaining() : null;
  saveGame({ seed: gameSeed, settings, elapsedMs: savedAtElapsed, game: game.toJSON(), kind: gameKind, round: reviewRound, countdownMs });
}

// Display tick, plus a save every 10 s of running time.
setInterval(() => {
  if (!timer.running) return;
  panel.setTime(timer.elapsed());
  if (timer.elapsed() - savedAtElapsed >= SAVE_EVERY_MS) persist();
}, 250);
// The countdown is checked more often, so a time-out lands close to zero.
setInterval(() => {
  if (!countdown.running) return;
  showCountdown();
  if (countdown.expired) onCountdownExpired();
}, 100);

document.addEventListener('visibilitychange', () => {
  syncTimer();
  if (document.visibilityState === 'hidden') persist();
});
window.addEventListener('focus', syncTimer);
window.addEventListener('blur', syncTimer);
window.addEventListener('pagehide', persist);

// A wrong guess flashes the country red, then puts back whatever colour it had (green if it was found earlier, red if missed, else none).
function flash(id) {
  const running = flashTimers.get(id);
  let before;
  if (running) { clearTimeout(running.timer); before = running.before; } // flashing again: keep the colour from before the first flash
  else before = countryState(svg, id);
  if (before === 'hover') before = null; // hover is the pointer's, not a result: restoring it would leave the country stuck lit once the pointer moves on
  setCountryState(svg, id, 'wrong');
  flashTimers.set(id, { before, timer: setTimeout(() => {
    flashTimers.delete(id);
    // Only undo our own red: the country may have turned green or red since.
    if (countryState(svg, id) === 'wrong') setCountryState(svg, id, before);
  }, FLASH_MS) });
}

// The play dock's progress bar and the label beside the pause button.
function syncProgress() {
  if (!game) return;
  panel.setProgress({ total: game.stats.total, results: game.results, asking: game.phase === 'asking' && !game.isComplete() });
}
const contextText = () => [topicOf(settings.mode).label, modeInfo(settings.mode).short.replace(' on the map', ''), regionLabel(settings.region)].join(' · ') + kindTag(gameKind);

// Each time a country comes up (and when a saved game resumes).
function showPrompt() {
  if (settings.mode === 'flag-name') presentFlag();
  else if (isMatch()) presentTray();
  else if (settings.mode === 'find') {
    panel.setPrompt(game.current.name, settings.flagHint ? flagUrl(game.current) : null);
    if (settings.flagHint) preloadUpcoming();
  }
  else if (settings.mode === 'capital-find') panel.setPrompt(capitalName(capitals, game.current.id));
  else if (anyOrderGame()) presentSelection();
  else presentTarget(game.phase === 'asking');
  panel.setTries(game.triesLeft, game.maxTries);
  panel.setHint(game.hint);
  panel.setStats(game.stats, timer.elapsed());
  syncProgress();
  debug?.refresh();
}

// How much of the map a panel covers, for the camera: the play and setup docks sit at the bottom (or on a short screen, a column on
// the left); the end panel is a side panel (a bottom sheet on a narrow screen). See layout.js.
const gamePanelEl = document.getElementById('game-panel'), endPanelEl = document.getElementById('end-panel');
const coverOf = (el) => {
  const width = el.hidden ? 0 : el.offsetWidth, height = el.hidden ? 0 : el.offsetHeight;
  return el === endPanelEl ? coverInset({ narrow: isNarrow(), side: true, width, height }) : dockCover({ short: isShort(), width, height });
};
const gameCover = () => coverOf(gamePanelEl);
// The play dock covers part of the map in every mode, so every camera move is framed in what it leaves free.
const wholeMapUnlessNarrow = gameCover;

// A camera that fits `box` into the part of the map the game panel leaves free.
const fitFree = (box, opts, cover = gameCover()) => vp.fitClear(box, ...size(), cover, opts);

// Games with the side panel: the camera frames the target with its neighbours, beside the panel at its current width
// (Pick the flag's is wider than the others'), or above the sheet on a narrow screen.
// A tall country (Chile) with that much room would need a zoom below the minimum and end up behind the dock, so the neighbours' room
// shrinks until the country itself fits the free part of the map.
const nameView = (country) => {
  const box = countryBox(country, projection);
  let view;
  for (const pad of [1.5, 1, 0.6, 0.3, 0.1, 0]) {
    view = fitFree(box, { pad, maxZoom: 6 });
    if (view.zoom > vp.MIN_ZOOM + 1e-6) break;
  }
  return view;
};

// The current country of a Name or Pick the flag game: fill and outline it (only while it is being asked), fly to it, and set up the answer controls.
function presentTarget(asking) {
  const target = game.current;
  panel.resetAnswer();
  setGuessLabels(svg, settings.mode === 'flag-pick' ? null : game.tried); // Name the country / capital: the wrong guesses so far are named on the map (none in Pick the flag)
  if (settings.mode === 'flag-pick') {
    panel.setFlagChoices(game.choices.map(({ id }) => ({ id, url: flagUrl(byId.get(id)) })), onPick);
    preloadUpcoming();
  } else if (settings.level === 'easy') panel.setChoices(game.choices, onPick);
  for (const id of game.tried) panel.markTried(id);
  setCountryTarget(svg, asking ? target.id : null);
  fly(nameView(target));
  if (asking) panel.focusAnswer();
  else panel.lockAnswer();
}

// Name the country, any order: the selected country is highlighted (nothing is at the start, or after one is done) and the answer
// controls are for it. The camera doesn't move: the player chose where to look.
function presentSelection() {
  const target = game.current;
  setGuessLabels(svg, game.tried);
  setCountryTarget(svg, target?.id ?? null);
  panel.setNoSelection(!target);
  if (!target) return;
  panel.resetAnswer();
  if (settings.level === 'easy') panel.setChoices(game.choices, onPick);
  else if (settings.level === 'medium') panel.setCountryList(game.remaining, onPick); // only the countries still to do
  for (const id of game.tried) panel.markTried(id);
  panel.focusAnswer();
}

// The player clicked (or the debug hook chose) a country to name. → true when it is now the selected one.
function selectCountry(id) {
  if (!game || !anyOrderGame() || !id || id === game.selected || game.select(id).type !== 'selected') return false;
  showPrompt();
  persist();
  syncTimer();
  return true;
}

// Match the flags: the tray (the first few unresolved flags), the selected one marked. Nothing is highlighted on the map: that would
// give the answer away.
const trayN = () => (isNarrow() ? TRAY_SIZE_PHONE : TRAY_SIZE);
const trayHandlers = {
  onSelect(id) {
    if (!game || game.select(id, trayN()).type !== 'selected') return;
    panel.setTraySelected(game.selected);
    panel.setTries(game.triesLeft, game.maxTries);
    panel.setHint(game.hint);
    persist();
    debug?.refresh();
  },
  // A flag dropped at a screen point: the country under it is the answer, unless it's the ocean, off the map, outside the region or done.
  onDrop(flagId, x, y) {
    if (!game) return;
    const el = document.elementFromPoint(x, y);
    const onMap = !!el?.closest?.('#map');
    const d = resolveDrop({ id: onMap ? countryIdAt(el) : null, onMap, outside: outsideIds, isDone: (id) => game.isDone(id) });
    if (d.kind === 'free') return trayHandlers.onSelect(flagId); // the flag stays in the tray (and is selected)
    const r = svg.getBoundingClientRect();
    const lonLat = clientToLonLat(view.state, r.width, r.height, x - r.left, y - r.top, projection);
    onResult(game.drop(flagId, d.id, lonLat, trayN()), lonLat);
  },
  // A dragged flag over a country that would take it: a dashed outline (not over the ocean, a done or outside country).
  onDragOver(x, y) {
    const el = document.elementFromPoint(x, y);
    const onMap = !!el?.closest?.('#map');
    const d = resolveDrop({ id: onMap ? countryIdAt(el) : null, onMap, outside: outsideIds, isDone: (id) => game?.isDone(id) });
    setDropTarget(svg, d.kind === 'answer' ? d.id : null);
  },
  onDragEnd() { setDropTarget(svg, null); },
};
function presentTray() {
  const n = trayN();
  panel.setTray(game.tray(n).map((id) => ({ id, url: flagUrl(byId.get(id)), left: game.triesLeftFor(id), max: game.maxTries })), game.selected, trayHandlers);
  preloadFlags(game.tray(n + 4).map((id) => flagUrl(byId.get(id))));
}

// Name the flag: show the flag as the question. Nothing is highlighted or framed (that would give the answer away); the labelled map is the answer.
function presentFlag() {
  panel.setFlagQuestion(flagUrl(game.current));
  preloadUpcoming();
}

// Builds the answer controls for the game's mode and level (once per game). Pick the flag builds its grid for each country.
function setupAnswerUi() {
  panel.setMode(settings.mode, settings.level);
  setLabelsActive(svg, LABEL_MODES.includes(settings.mode) && settings.showNames); // the country-name overlay: the flag and capital modes' map, unless turned off
  if (isClickGame() || settings.mode === 'flag-pick' || isMatch()) return;
  if (settings.level === 'medium' && !anyOrderGame()) { // (any order builds the list for each selection)
    if (settings.mode === 'capital-name') panel.setCountryList(capitalList, onPick, CAPITAL_ALT_NAMES);
    else panel.setCountryList(countries, onPick);
  }
  if (settings.level === 'hard') panel.onGuess(onGuessText);
}

// The settings line: end screen and ?debug. A review counts its own countries and says which round it is.
const settingsLine = () => describeSettings(settings, pool.length, countries.length, { kind: gameKind, round: reviewRound ?? 1, total: game.stats.total });

// The region (or the world) framed in what the end panel leaves free.
const endView = () => vp.fitClear(homeBox ?? worldBox(), ...size(), coverOf(endPanelEl), { pad: homeBox ? 0.25 : 0 });

function showEnd() {
  timer.pause();
  syncTimer();
  clearGame();
  setCountryTarget(svg, null);
  setCapitalMarker(svg, null);
  setGuessLabels(svg, null);
  setLabelsActive(svg, false);
  panel.hide();
  const results = game.results;
  // The capital modes list "Kenya · Nairobi".
  const label = (id) => (isCapitalMode() ? `${byId.get(id).name} · ${answerName(id)}` : byId.get(id).name);
  const named = (pred) => results.filter(pred).map(({ id }) => ({ id, name: label(id) }));
  const toReview = reviewIds(results);
  const { stats: updated, newBest } = recordGame(stats, {
    mode: settings.mode, level: settings.level, region: settings.region, count: settings.count, maxTries: settings.maxTries,
    poolSize: pool.length, countdown: settings.countdown, anyOrder: settings.anyOrder, kind: gameKind, endedEarly: game.endedEarly, found: game.stats.found, total: game.stats.total,
    firstTry: game.stats.firstTry, missed: game.stats.missed, timeMs: settings.timer ? timer.elapsed() : null,
    line: settingsLine(), results, date: new Date().toISOString(),
  });
  stats = updated;
  saveStats(stats);
  // A finished normal game that didn't set a best shows the standing one; reviews and ended games show neither.
  const best = gameKind === 'game' && !game.endedEarly && !newBest ? stats.bests[bestKey(settings, pool.length)] : null;
  endPanel.showEnd(
    {
      stats: game.stats, timeMs: timer.elapsed(), endedEarly: game.endedEarly, kind: gameKind,
      missed: named((r) => r.outcome === 'missed'), shaky: named(isShaky), showShaky: game.maxTries > 1,
      unreached: named((r) => r.outcome === 'unreached'), reviewCount: toReview.length,
      settingsLine: settingsLine(), showTime: settings.timer, newBest, bestText: best ? formatBest(best) : null,
      showFlags: showFlagNow(), flagUrl: (id) => flagUrl(byId.get(id)),
      scoreWord: isMatch() ? 'placed correctly' : 'found', practiceCount: weakestFor(settings).length,
    },
    {
      onSelect(id) {
        setCountryHighlight(svg, id);
        showCapitalDot(id, results.find((r) => r.id === id)?.outcome === 'missed' ? 'missed' : 'correct'); // the capital modes show its dot
        fly(fitFree(countryBox(byId.get(id), projection), undefined, coverOf(endPanelEl)));
      },
      onPlayAgain: () => exitToStart({ setup: true }), // back to the dock, with the same options
      onPractice: () => startPractice(),
      onTopics: () => exitToStart(),
      onReview: () => startReview(toReview, gameKind === 'review' ? reviewRound + 1 : 1),
    },
  );
  fly(endView()); // the coloured map stays in view beside the panel
  debug?.refresh();
}

function reveal(id, timedOut = false) {
  const country = byId.get(id);
  setCountryTarget(svg, null);
  setCountryState(svg, id, 'missed');
  showCapitalDot(id, 'missed');
  say('reveal', id, undefined, timedOut);
  panel.setStats(game.stats);
  syncProgress();
  if (isMatch() || anyOrderGame()) { // resolved at once: no Next. The camera stays where it is (a zoom in and back out on every miss was jarring); the country turns red.
    if (game.isComplete()) return showEnd();
    return showPrompt();
  }
  if (!isClickGame()) panel.lockAnswer();
  fly(isClickGame() ? fitFree(countryBox(country, projection), undefined, wholeMapUnlessNarrow()) : nameView(country));
  panel.showNext(onNext);
}

// A reveal that isn't the result of an answer (a skip or a time-out).
function revealAndSave(id, timedOut = false) {
  reveal(id, timedOut);
  persist();
  syncTimer();
}

// The game's home view: the region's frame, or the whole world. (The manual reset control always goes to the whole world.)
// On a narrow screen the sheet covers the lower part of the map, so the home view is framed in what is left above it.
const worldBox = () => [-vp.W / 2, -vp.H / 2, vp.W / 2, vp.H / 2];
const homeView = () => {
  if (previewing) return previewView();
  const cover = wholeMapUnlessNarrow();
  return vp.fitClear(homeBox ?? worldBox(), ...size(), cover, { pad: homeBox ? 0.25 : 0 });
};

// Sets up the region for a game that is starting or continuing: its countries, the grey-out, the home frame and the camera.
// `extraIds` are countries that must stay playable even if the region table has changed since (the saved game's own order).
function applyRegion(region, extraIds = []) {
  pool = countriesInRegion(countries, region);
  homeBox = regionFrame(pool, region, projection);
  if (region === null || pool === countries) {
    outsideIds = null;
    setOutsideRegion(svg, null);
    setLabelsOutside(svg, null);
  } else {
    outsideIds = new Set([...pool.map((c) => c.id), ...extraIds]);
    setOutsideRegion(svg, outsideIds);
    setLabelsOutside(svg, outsideIds);
  }
  view.set(homeView());
}


// Any order: only the game's own countries can be clicked (a count below the region's size, or a review's set), so the rest are greyed.
function restrictToGame() {
  const ids = new Set(game.toJSON().order);
  if (ids.size >= countries.length) return;
  outsideIds = ids;
  setOutsideRegion(svg, ids);
  setLabelsOutside(svg, ids);
}

// Draws the map again with another projection or centre country (`next` is the new projection object), then puts everything back:
// country colours, highlight, target, the grey-out, the capital's dot and the labels. The camera stays on the same lon/lat at the
// same zoom. Progress, tries and timers are not touched.
function rebuildMap(next) {
  const board = snapshotBoard(svg);
  const [cw, ch] = size();
  const at = projection.invert(vp.clientToMap(state, cw, ch, cw / 2, ch / 2).map((v, i) => (i ? -v : v) / 100)); // the lon/lat in the middle of the screen
  const zoom = state.zoom;
  cancelFly();
  projection = next;
  vp.setWorld(projection);
  ({ microstates } = renderMap(svg, countries, projection, territories));
  renderLabels(svg, countries, projection);
  appliedUpp = 0; // the new elements get their zoom-dependent sizes on the next view change
  syncTerrain();
  restoreBoard(svg, board);
  redrawPins();
  if (pool !== countries) homeBox = regionFrame(pool, settings.region, projection);
  if (exploring) applyExplore({ move: false }); // Explore's region, names and dots are re-applied
  if (previewing) { previewing = false; previewRegion(setupDock.settings.region, false); } // the preview's grey and highlight are re-applied
  const xy = at && Number.isFinite(at[0]) && Number.isFinite(at[1]) ? projection.project(at) : null;
  // The whole-world view goes to the new home (a new centre country is then in the middle); a zoomed view stays on the same place.
  if (!xy) view.set(vp.reset(cw, ch));
  else if (zoom <= 1.01) view.set(homeView());
  else view.set(vp.normalise({ cx: xy[0] * 100, cy: -xy[1] * 100, zoom }, cw, ch));
}


function onNext() {
  game.next();
  setCapitalMarker(svg, null);
  panel.hideNext();
  panel.setMessage('');
  if (game.isComplete()) return showEnd();
  if (isClickGame()) fly(homeView()); // back out from the revealed country (Name and Pick the flag fly straight to the next target)
  showPrompt();
  persist();
  syncTimer();
}

// Clears colours, highlight, flashes and the end panel, and resets the camera.
function resetBoard() {
  cancelFly();
  for (const f of flashTimers.values()) clearTimeout(f.timer);
  flashTimers.clear();
  for (const el of svg.querySelectorAll('[data-state]')) el.removeAttribute('data-state');
  setCountryHighlight(svg, null);
  setCountryTarget(svg, null);
  setCapitalMarker(svg, null);
  flagPinSpots.clear();
  setFlagPins(svg, []);
  setDropTarget(svg, null);
  setOutsideRegion(svg, null);
  setRegionInside(svg, null);
  regionLabelEl.hidden = true;
  previewing = false;
  setLabelsOutside(svg, null);
  setGuessLabels(svg, null);
  setLabelsActive(svg, false);
  setCapitalMarkers(svg, null);
  outsideIds = null;
  pool = countries;
  homeBox = null;
  endPanel.hideEnd();
  view.set(vp.reset(...size()));
  panel.hideNext();
  panel.setMessage('');
}

// Back to the start card (Continue / New game if there's a save, else Play). No game is live until one is picked.
function exitToStart({ setup = false } = {}) {
  resetBoard();
  game = null;
  countdownId = null;
  gameKind = 'game';
  reviewRound = null;
  timer = createTimer();
  panel.hide();
  showStartCard();
  if (setup) openSetup(topicOf(prefs.mode).id);
  syncTimer();
}

// On a narrow screen the sheet's height depends on its content, so once a game's first question is up the home view is framed again
// above it (a wide screen's home view doesn't depend on the panel).
function reframe() {
  if (isClickGame() || isMatch() || anyOrderGame()) view.set(homeView()); // frame the map above the dock (Name and Pick the flag frame their target instead)
}

// Starts a game with the current `settings`, replacing any saved one; the timer starts from 0. kind: 'game', or 'review' (with its
// round number) or 'practice', which play just `ids` (shuffled with the seed's rng; the distractors still come from the region's pool).
function beginGame(kind = 'game', round = null, ids = null) {
  clearGame();
  resetBoard();
  gameSeed = seed;
  applyRegion(settings.region);
  gameKind = kind;
  reviewRound = round;
  countdownId = null; // the first country gets a full countdown
  game = MODES[settings.mode].create(pool, settings, seed === null ? Math.random : mulberry32(seed), ids);
  if (anyOrderGame()) restrictToGame();
  setupAnswerUi();
  panel.show();
  panel.setContext(contextText());
  panel.setTimerVisible(settings.timer);
  timer = createTimer();
  showPrompt();
  reframe();
  persist();
  syncTimer();
}

const forMode = (s) => (hasCountdown(s) ? s : { ...s, countdown: 0 }); // Match the flags and any-order games have no countdown
function newGame() {
  settings = forMode({ ...prefs });
  beginGame();
}

// A review or practice game of just `ids`; the start card's prefs are untouched.
function startFixedSet(ids, kind, round = null) {
  if (ids.length) beginGame(kind, round, ids);
}

// A review round after a game: the same mode, level, tries, timer, flags and region as the game that just ended (`settings` is
// still its own).
const startReview = (ids, round) => startFixedSet(ids, 'review', round);

// The weakest countries on record for the card's mode and region, worst first (see stats.js).
const weakestFor = (s) => weakest(stats, s.mode, countriesInRegion(countries, s.region).map((c) => c.id), undefined, (id) => byId.get(id).name);

// "Practise your weakest": those countries with the card's options (the count is ignored). Replaces any saved game, like New game.
function startPractice() {
  settings = forMode({ ...prefs });
  startFixedSet(weakestFor(settings).map((w) => w.id), 'practice');
}

function continueGame(restored, saved) {
  resetBoard();
  game = restored;
  gameSeed = saved.seed ?? null;
  gameKind = saved.kind;     // loadGame has checked these: a bad kind or round is a normal game
  reviewRound = saved.round;
  settings = forMode(normaliseSettings(saved.settings)); // {} (an M4 save) continues with the defaults; no region = World, no mode = Find
  applyRegion(settings.region, saved.game.order);
  // The same country with the same time left (a save without countdownMs, or a revealed country, starts a full countdown / none).
  countdownId = game.phase === 'asking' ? game.current?.id ?? null : null;
  countdown = createCountdown({ total: settings.countdown * 1000, remaining: saved.countdownMs ?? undefined });
  if (anyOrderGame()) restrictToGame();
  setupAnswerUi();
  panel.show();
  panel.setContext(contextText());
  panel.setTimerVisible(settings.timer);
  timer = createTimer({ elapsed: saved.elapsedMs });
  savedAtElapsed = saved.elapsedMs;
  for (const { id, outcome } of game.results) {
    setCountryState(svg, id, outcome === 'found' ? 'correct' : 'missed');
    if (isMatch() && outcome === 'found') addPin(id, null);
  }
  showPrompt();
  reframe();
  if (game.phase === 'revealed') {
    showCapitalDot(game.current.id, 'missed');
    say('reveal', game.current.id); // Find: no fly, the camera starts at the home view
    panel.showNext(onNext);
  }
  syncTimer();
}

panel.onSkip(() => {
  const r = game?.skip();
  if (r?.type === 'revealed') revealAndSave(r.id); // r.id: in Match the flags the skipped flag is not the current one any more
});

// What the game said about an answer: a map click (Find, Name the flag), a pick (Easy, Medium, Pick the flag) or a typed guess (Hard).
// Match the flags: a small flag pin on each country a flag was placed on (country id → where it landed).
const flagPinSpots = new Map();
const redrawPins = () => setFlagPins(svg, [...flagPinSpots].map(([id, lonLat]) => ({ id, lonLat, url: flagUrl(byId.get(id)) })));
// Where a pin goes for a country with no recorded drop (a continued game): the middle of its box.
function boxCentreLonLat(id) {
  const b = countryBox(byId.get(id), projection);
  const ll = b && projection.invert([(b[0] + b[2]) / 200, -(b[1] + b[3]) / 200]);
  return ll && Number.isFinite(ll[0]) && Number.isFinite(ll[1]) ? ll : null;
}
function addPin(id, lonLat) {
  const at = lonLat ?? boxCentreLonLat(id);
  if (at) { flagPinSpots.set(id, at); redrawPins(); }
}

function onResult(r, lonLat = null) {
  if (r.type === 'ignored') return; // ignored answers aren't saved
  if (r.type === 'unknown') return panel.setMessage(settings.mode === 'capital-name' ? MSG_UNKNOWN_CAPITAL : MSG_UNKNOWN, 'wrong'); // no try used, the text stays so it can be fixed
  if (r.type === 'ambiguous') return panel.setMessage(formatAmbiguous(r.ids.map((id) => byId.get(id).name)), 'wrong');
  if (r.type === 'already') { // any order: a country already done is named for free
    panel.setMessage(MSG_ALREADY, 'wrong');
    panel.clearAnswer();
    return;
  }
  if (r.type === 'repeat') {
    panel.setMessage(formatTried(answerName(r.id)), 'wrong');
    panel.clearAnswer();
    return;
  }
  const click = isClickGame();
  if (r.type === 'correct') {
    setCountryTarget(svg, null);
    setCountryState(svg, r.id, 'correct');
    showCapitalDot(r.id, 'correct');
    if (isMatch()) addPin(r.id, lonLat);
    say('correct', r.id);
    if (game.isComplete()) return showEnd();
    if (click) fly(homeView()); // Name and Pick the flag fly straight to the next target
    showPrompt();
  } else if (r.type === 'wrong') {
    flash(r.id);
    if (!click && !isMatch()) { panel.markTried(r.id); panel.clearAnswer(); }
    if (!click && ['name', 'capital-name'].includes(settings.mode)) setGuessLabels(svg, game.tried);
    panel.setTries(r.triesLeft, game.maxTries);
    panel.setHint(r.hint);
    panel.setStats(game.stats);
    syncProgress();
    if (r.revealed) reveal(r.targetId);
    else {
      say('wrong', r.id, r.km);
      if (isMatch()) presentTray(); // that flag's tries squares
      if (!click) panel.focusAnswer();
    }
  }
  persist(); // only real changes are saved
  syncTimer();
}
const onPick = (id) => { if (game && !isClickGame()) onResult(game.pick(id)); };
const onGuessText = (text) => { if (game && !isClickGame()) onResult(game.guessText(text)); };

svg.addEventListener('countryclick', (e) => {
  if (exploring) { // Explore: a click on a country opens its card; the sea closes it; greyed countries do nothing
    const { id } = e.detail;
    if (id) selectExplore(id);
    else closeExploreCard();
    return;
  }
  if (game && anyOrderGame()) { // any order: a click on a country still to do selects it; anything else does nothing
    const { id } = e.detail;
    if (id && (!outsideIds || outsideIds.has(id))) selectCountry(id);
    return;
  }
  if (!game || !(isClickGame() || isMatch())) return; // map clicks do nothing in Name the country and Pick the flag
  if (isMatch() && !game.selected) return;            // Match the flags: select a flag first (a stray click costs nothing)
  const { id, lonLat } = e.detail;
  if (id && outsideIds && !outsideIds.has(id)) return; // outside the region: no try cost, no message
  onResult(game.click(id, lonLat), lonLat);
});

// --- The start flow: Pick a topic (overlay) → Set up (dock, with the region previewed on the map) → Play ---
// The last mode played in each topic this session; the topic of the remembered (prefs) mode starts from that.
const lastMode = new Map([[topicOf(prefs.mode).id, prefs.mode]]);
const regionLabelEl = document.getElementById('region-label');
const poolSizeOf = (region) => countriesInRegion(countries, region).length;
const bestOf = (mode) => stats.bests[bestKey({ ...prefs, mode }, poolSizeOf(prefs.region))] ?? null; // the standing best for the remembered options
const refreshStart = () => {
  const practiceCount = (s) => weakestFor(s).length;
  topicOverlay.refresh(bestOf);
  setupDock.refresh({ bests: stats.bests, practiceCount });
};

// The setup dock covers the bottom of the map: the preview is framed above it.
const SETUP_MARGIN = 16;
const previewView = () => vp.fitClear(homeBox ?? worldBox(), ...size(), dockCover({ short: isShort(), width: setupDock.width, height: setupDock.height, margin: SETUP_MARGIN }), { pad: homeBox ? 0.25 : 0 });
let previewing = false;
// The chosen region while setting up: grey outside (not clickable), highlighted inside, the camera on its frame, and a label.
function previewRegion(region, move = true) {
  previewing = true;
  const inRegion = countriesInRegion(countries, region);
  homeBox = region === null || inRegion === countries ? null : regionFrame(inRegion, region, projection);
  const ids = homeBox ? new Set(inRegion.map((c) => c.id)) : null;
  setOutsideRegion(svg, ids);
  setRegionInside(svg, ids);
  setLabelsOutside(svg, ids);
  regionLabelEl.textContent = regionPreviewLabel(region, inRegion.length);
  regionLabelEl.hidden = false;
  if (move) fly(previewView());
}
function endPreview() {
  if (!previewing) return;
  previewing = false;
  setOutsideRegion(svg, null);
  setRegionInside(svg, null);
  setLabelsOutside(svg, null);
  regionLabelEl.hidden = true;
  homeBox = null;
}
// Closes whatever part of the start flow is up (a game is starting, or being continued).
function closeStart() {
  topicOverlay.hide();
  setupDock.close();
  endPreview();
}

function openSetup(topicId) {
  const modes = topicModes(topicId);
  const mode = lastMode.get(topicId) ?? (modes.includes(prefs.mode) ? prefs.mode : modes[0]);
  if (prefs.mode !== mode) { prefs = { ...prefs, mode }; savePrefs(prefs); }
  topicOverlay.hide();
  setupDock.open({
    topic: topicId,
    settings: prefs,
    totalCountries: countries.length,
    regionOptions: regionOptions(countries),
    bests: stats.bests,
    practiceCount: (s) => weakestFor(s).length,
    onChange(s, before) {
      prefs = s;
      savePrefs(s);
      lastMode.set(topicOf(s.mode).id, s.mode);
      if (s.region !== before.region) previewRegion(s.region);
    },
    onBack: showTopics,
    onPlay: () => { closeStart(); newGame(); },
    onPractice: () => { closeStart(); startPractice(); },
  });
  previewRegion(prefs.region);
}

// --- Explore (M22): browse the map with names on; click a country for its card. Not a game: no timer, no saves, nothing recorded. ---
let exploring = false;
let explorePrefs = loadExplorePrefs();    // region, names, capitals: kept apart from the game's options
let exploreId = null;                      // the country whose card is open
const explorePool = () => countriesInRegion(countries, explorePrefs.region);
// Nothing covers the map until a card opens (and the camera doesn't move for that), so the region is framed in the whole map.
const exploreView = () => vp.fitClear(homeBox ?? worldBox(), ...size(), dockCover({ short: isShort() }), { pad: homeBox ? 0.25 : 0 });

// Puts the map in step with the prefs: the region (greyed outside, framed), the names, the capital dots, and the open card.
function applyExplore({ move = true } = {}) {
  const inRegion = explorePool();
  homeBox = inRegion === countries ? null : regionFrame(inRegion, explorePrefs.region, projection);
  outsideIds = homeBox ? new Set(inRegion.map((c) => c.id)) : null;
  setOutsideRegion(svg, outsideIds);
  setLabelsOutside(svg, outsideIds);
  setLabelsActive(svg, explorePrefs.names);
  setCapitalMarkers(svg, explorePrefs.capitals ? inRegion.map((c) => ({ id: c.id, lonLat: capitalLonLat(capitals, c.id) })) : null);
  if (exploreId && outsideIds && !outsideIds.has(exploreId)) closeExploreCard(); // its country is now outside
  if (move) fly(exploreView());
}

// Opens the card for a country: Name-style highlight, its capital's dot, its name always labelled; the camera stays.
function selectExplore(id) {
  const c = byId.get(id);
  if (!exploring || !c || (outsideIds && !outsideIds.has(id))) return false;
  exploreId = id;
  setCountryTarget(svg, id);
  setGuessLabels(svg, [id]);
  setCapitalMarker(svg, capitalLonLat(capitals, id), 'correct');
  exploreDock.showCard(exploreCard(c, { capitals, pool: explorePool() }), flagUrl(c));
  debug?.refresh();
  return true;
}
function closeExploreCard() {
  exploreId = null;
  setCountryTarget(svg, null);
  setGuessLabels(svg, null);
  setCapitalMarker(svg, null);
  exploreDock.closeCard();
  debug?.refresh();
}

function openExplore() {
  mapMenu.close({ focus: false });
  topicOverlay.hide();
  exploring = true;
  exploreId = null;
  exploreDock.open({
    prefs: explorePrefs,
    totalCountries: countries.length,
    regionOptions: regionOptions(countries),
    onChange(p, before) {
      explorePrefs = p;
      saveExplorePrefs(p);
      applyExplore({ move: p.region !== before.region });
    },
    onBack: leaveExplore,
    onCardClose: closeExploreCard,
    onNearby(id) { fly(fitFree(countryBox(byId.get(id), projection), { pad: 1.5, maxZoom: 6 }, dockCover({ short: isShort(), width: exploreDock.width, height: exploreDock.height, margin: SETUP_MARGIN }))); selectExplore(id); exploreDock.focusCard(); },
    onPlay(region) { prefs = { ...prefs, region }; savePrefs(prefs); leaveExplore(); },
  });
  applyExplore();
  debug?.refresh();
}

// Back to Pick a topic: the map is cleared and the saved game (if any) is offered as ever.
function leaveExplore() {
  exploring = false;
  exploreId = null;
  exploreDock.close();
  resetBoard();
  showTopics();
}

// Pick a topic. Continue / New game sit under the tiles when there's a save that still fits the country data.
function showTopics() {
  mapMenu.close({ focus: false });
  setupDock.close();
  if (previewing) { endPreview(); fly(vp.reset(...size())); }
  const saved = loadGame();
  const savedSettings = normaliseSettings(saved?.settings);
  const restored = saved && MODES[savedSettings.mode].restore(saved.game, savedSettings);
  if (saved && !restored) clearGame();
  topicOverlay.show({
    bestOf,
    saved: restored ? { text: savedStripText({ mode: savedSettings.mode, kind: saved.kind, region: savedSettings.region, ...restored.stats }) } : null,
    onTopic: openSetup,
    onExplore: openExplore,
    onStats: () => statsPanel.open({ stats, mode: prefs.mode, nameOf: answerName, flagUrl: (id) => flagUrl(byId.get(id)), hasSavedGame: loadGame() !== null }),
    onContinue: () => { closeStart(); continueGame(restored, saved); },
    onNewGame: () => { closeStart(); newGame(); },
  });
}
const showStartCard = showTopics;
showTopics();

// ?debug: readout panel with a target-distance picker. Loaded lazily; normal play never fetches it.
if (params.has('debug')) {
  const { initDebug } = await import('./debug.js');
  debug = initDebug({ svg, countries, view, getMicrostateCount: () => microstates.length, getView: () => ({ ...mapChoice }), seed, getTarget: () => game?.current ?? null, getTray: () => (game?.tray ? game.tray(trayN()) : null), getTimer: () => timer, getSettings: () => (game ? settingsLine() : null), getChoices: () => game?.choices ?? null, getCountdown: () => (timedAsking() ? countdown.remaining() : null), getCapital: () => (game?.current && isCapitalMode() ? capitalName(capitals, game.current.id) : null), onSelect: selectCountry, getTerrain: () => (mapChoice.terrain ? terrainLayer.stats() : null), getExplore: () => ({ open: exploring, region: explorePrefs.region, selected: exploreId, names: explorePrefs.names, capitals: explorePrefs.capitals }), onExploreSelect: selectExplore, onClearSave: clearGame, onClearStats: resetStats });
}
