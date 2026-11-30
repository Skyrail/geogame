// ?debug readout panel. Imported lazily from main.js, so normal play loads nothing extra.

import { distanceToBorderKm } from './geo/distance.js';
import { countryIdAt } from './map/render.js';

// True when the code runs from a build's versioned folder (<page>/<version>/js/debug.js) rather than from source
// (<page>/js/debug.js), where there is no version.txt to ask for (and a 404 would log a console error).
export function inVersionedFolder(moduleUrl = import.meta.url, pageUrl = globalThis.document?.baseURI) {
  try { return new URL('..', moduleUrl).href !== new URL('.', pageUrl).href; } catch { return false; }
}

// The release version from version.txt (written next to index.html by tools/build-site.mjs), or 'dev' when running
// from source or it's unreadable. Resolved against the page, since the build puts it beside index.html.
export async function loadVersion(fetchFn = globalThis.fetch, inBuild = true) {
  if (!inBuild) return 'dev';
  try {
    const res = await fetchFn('version.txt', { cache: 'no-cache' });
    const text = res.ok ? (await res.text()).trim() : '';
    return /^[\w.-]{1,64}$/.test(text) ? text : 'dev';
  } catch {
    return 'dev';
  }
}

export function initDebug({ svg, countries, view, getMicrostateCount = () => 0, getView = () => ({ projection: 'winkel-tripel', centre: null }), seed = null, getTarget = () => null, getTray = () => null, getTimer = () => null, getSettings = () => null, getChoices = () => null, getCapital = () => null, getCountdown = () => null, onSelect = () => false, getExplore = () => null, getTerrain = () => null, onExploreSelect = () => false, onClearSave = () => {}, onClearStats = () => {} }) {
  const byId = new Map(countries.map((c) => [c.id, c]));

  const panel = document.createElement('div');
  panel.className = 'debug-panel';
  panel.innerHTML = `
    <div>Hover: <b data-f="hover">–</b></div>
    <div>Click: <b data-f="click">–</b></div>
    <div>Zoom: <b data-f="zoom">1.0×</b> · microstates: <b data-f="micro">${getMicrostateCount()}</b></div>
    <div>Map: <b data-f="map">–</b></div>
    <div>Playing: <b data-f="playing">–</b> · seed: <b>${seed ?? 'random'}</b></div>
    <div>Version: <b data-f="version">…</b></div>
    <label>Target
      <select data-f="target"></select>
    </label>
    <div data-f="distance">Target – · click to measure</div>
    <div>Settings: <b data-f="settings">no game</b></div>
    <div data-row="choices" hidden>Choices: <b data-f="choices">–</b></div>
    <div>Timer: <b data-f="timer">–</b> <button type="button" data-f="clear">Clear save</button> <button type="button" data-f="clear-stats">Clear stats</button></div>`;
  document.body.append(panel);

  const f = (name) => panel.querySelector(`[data-f="${name}"]`);
  const select = f('target');
  for (const c of [...countries].sort((a, b) => a.name.localeCompare(b.name))) {
    select.add(new Option(`${c.name} (${c.id})`, c.id));
  }

  let lastLonLat = null;
  const showDistance = () => {
    const target = byId.get(select.value);
    if (!lastLonLat) { f('distance').textContent = `Target ${target.id} · click the map to measure`; return; }
    const d = distanceToBorderKm(lastLonLat, target.polygons);
    f('distance').textContent = d === 0 ? `Target ${target.id} · inside` : `Target ${target.id} · ${Math.round(d)} km`;
  };
  select.addEventListener('change', showDistance);

  svg.addEventListener('pointerover', (e) => {
    f('hover').textContent = countryIdAt(e.target) ?? '–';
  });
  svg.addEventListener('pointerleave', () => { f('hover').textContent = '–'; });

  svg.addEventListener('countryclick', (e) => {
    const { id, lonLat } = e.detail;
    lastLonLat = lonLat;
    const where = lonLat ? `${lonLat[0].toFixed(2)}, ${lonLat[1].toFixed(2)}` : 'outside map';
    f('click').textContent = id ? `${id} · ${byId.get(id)?.name} · ${where}` : `ocean · ${where}`;
    showDistance();
  });

  f('clear-stats').addEventListener('click', () => {
    onClearStats();
    f('clear-stats').textContent = 'Cleared';
    setTimeout(() => { f('clear-stats').textContent = 'Clear stats'; }, 1000);
  });
  f('clear').addEventListener('click', () => {
    onClearSave();
    f('clear').textContent = 'Cleared';
    setTimeout(() => { f('clear').textContent = 'Clear save'; }, 1000);
  });

  // Called by main.js whenever the current question or the timer state changes, so you can play quickly by hand.
  const refresh = () => {
    const t = getTarget();
    const ex = getExplore();
    f('playing').textContent = ex?.open ? `explore${ex.selected ? ` · ${ex.selected}` : ''}` : t ? `${t.name} (${t.id})` : '–';
    f('settings').textContent = getSettings() ?? 'no game';
    f('micro').textContent = getMicrostateCount();
    f('map').textContent = `${getView().projection} · ${getView().centre ?? 'Greenwich'}`;
    const choices = getChoices(); // Easy Name games and every Pick the flag game: the buttons or flags, in order
    panel.querySelector('[data-row="choices"]').hidden = !choices;
    if (choices) f('choices').textContent = choices.map((c) => `${c.name ?? byId.get(c.id)?.name} (${c.id})`).join(' · ');
    const timer = getTimer();
    f('timer').textContent = timer ? `${timer.running ? 'running' : 'paused'} · ${Math.round(timer.elapsed())} ms` : '–';
  };
  setInterval(refresh, 500);
  loadVersion(globalThis.fetch, inVersionedFolder()).then((v) => { f('version').textContent = v; });

  view.onChange((state) => { f('zoom').textContent = `${state.zoom.toFixed(1)}×`; });
  select.value = 'FRA';

  // Read-only hook for the Playwright specs (e2e/): plain ids and data, never DOM nodes or live game objects. Exists only under ?debug.
  const plainId = (c) => ({ id: c.id, name: c.name ?? byId.get(c.id)?.name ?? null });
  window.__geogame = Object.freeze({
    target: () => { const t = getTarget(); const capital = getCapital(); return t ? { ...plainId(t), ...(capital ? { capital } : {}) } : null; }, // capital: the capital modes only
    choices: () => getChoices()?.map(plainId) ?? null,
    tray: () => getTray(), // Match the flags: the ids in the tray, in order (null in the other modes)
    settings: () => getSettings(),
    view: () => ({ ...getView() }), // { projection, centre } (centre: a country id, or null for Greenwich)
    select: (id) => onSelect(id), // Name the country in any order: selects a country (true when it took); false in every other game
    terrain: () => getTerrain(), // the terrain layer: { level, cached, ready, failed, waiting, loading, meta } (null when it is off)
    explore: () => getExplore(), // Explore: { open, region, selected, names, capitals } (null before the page is ready)
    exploreSelect: (id) => onExploreSelect(id), // Explore: opens a country's card (true when it took)
    countdown: () => getCountdown(), // ms left for the current country, or null (Off, or not asking)
  });
  return { refresh };
}
