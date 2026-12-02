// Choosing how the world is drawn: the projection and the centre. Plain DOM, no game or map logic.
//
// createMapControls() builds one set of controls (a projection select and a "Centre on" select);
// the start card's Map row and the in-game popover each hold one. initMapMenu() is the globe button and its popover.

import { PROJECTION_IDS, PROJECTION_LABELS, GREENWICH } from '../map-prefs.js';
import { CENTRES, CENTRE_IDS } from '../map/projections/index.js';
import { normaliseTerrain } from '../map/terrain.js';

let uid = 0;

export function createMapControls(doc, { onChange }) {
  const id = `map-ctl-${uid++}`;
  let choice = { projection: PROJECTION_IDS[0], centre: null, terrain: null };

  const make = (tag, className, text) => { const e = doc.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };
  const root = make('div', 'map-controls');

  // Projection: a native <select> (compact, and the keyboard and touch pickers come for free).
  const projRow = make('div', 'map-row');
  const legend = make('label', 'map-legend', 'Map');
  const select = doc.createElement('select');
  select.id = `${id}-projection`;
  select.className = 'map-select';
  legend.htmlFor = select.id;
  for (const p of PROJECTION_IDS) select.add(new Option(PROJECTION_LABELS[p], p));
  projRow.append(legend, select);

  // Centre on: Greenwich or one of the preset centres (their seams cut the least land; see CENTRES).
  const centreRow = make('div', 'map-row');
  const centreLabel = make('label', 'map-legend', 'Centre on');
  const centreSelect = doc.createElement('select');
  centreSelect.id = `${id}-centre`;
  centreSelect.className = 'map-select';
  centreLabel.htmlFor = centreSelect.id;
  centreSelect.add(new Option(GREENWICH, ''));
  for (const c of CENTRE_IDS) centreSelect.add(new Option(CENTRES[c].label, c));
  centreRow.append(centreLabel, centreSelect);

  // Background: plain, or the shaded-relief terrain behind the outlines (an experiment).
  const bgRow = make('div', 'map-row');
  const bgLabel = make('label', 'map-legend', 'Background');
  const bgSelect = doc.createElement('select');
  bgSelect.id = `${id}-background`;
  bgSelect.className = 'map-select';
  bgLabel.htmlFor = bgSelect.id;
  bgSelect.add(new Option('Plain', 'plain'));
  bgSelect.add(new Option('Terrain', 'standard'));
  bgSelect.add(new Option('Terrain (light, for phones)', 'light')); // a quarter of the pixels: for phones and low-powered devices
  bgRow.append(bgLabel, bgSelect);

  root.append(projRow, centreRow, bgRow);

  const render = () => {
    select.value = choice.projection;
    centreSelect.value = choice.centre ?? '';
    bgSelect.value = choice.terrain ?? 'plain';
  };

  const controls = {
    el: root,
    get choice() { return { ...choice }; },
    set(next) { choice = { projection: next.projection, centre: next.centre ?? null, terrain: normaliseTerrain(next.terrain) }; render(); },
    focusFirst() { select.focus(); },
  };

  select.addEventListener('change', () => {
    choice = { ...choice, projection: select.value };
    onChange?.({ ...choice });
  });
  bgSelect.addEventListener('change', () => {
    choice = { ...choice, terrain: normaliseTerrain(bgSelect.value) };
    onChange?.({ ...choice });
  });
  centreSelect.addEventListener('change', () => {
    choice = { ...choice, centre: centreSelect.value || null };
    onChange?.({ ...choice });
  });
  // Keys stay inside the controls: the page's own key handlers (Enter = Next, 1–4 answer, arrows pan, Esc pauses) must not act on a key
  // typed here. Esc bubbles up so the popover can close.
  root.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });

  render();
  return controls;
}

// The map button (in the control column) and its popover. `onOpen`/`onClose` let main.js pause and resume the timer.
export function initMapMenu({ onChange, onOpen, onClose }, doc = document) {
  const button = doc.getElementById('map-btn'), popover = doc.getElementById('map-popover');
  const controls = createMapControls(doc, { onChange });
  popover.append(controls.el);

  const menu = {
    controls,
    get isOpen() { return !popover.hidden; },
    open() {
      if (menu.isOpen) return;
      popover.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      controls.focusFirst();
      onOpen?.();
    },
    close({ focus = true } = {}) {
      if (!menu.isOpen) return;
            popover.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      if (focus) button.focus();
      onClose?.();
    },
    set(choice) { controls.set(choice); },
    setAvailable(on) { button.hidden = !on; if (!on) menu.close({ focus: false }); },
  };

  button.addEventListener('click', () => (menu.isOpen ? menu.close() : menu.open()));
  popover.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); menu.close(); } });
  // A click or tap anywhere else closes it (a map click is still a map click).
  doc.addEventListener('pointerdown', (e) => { if (menu.isOpen && !popover.contains(e.target) && !button.contains(e.target)) menu.close({ focus: false }); });
  return menu;
}
