// Choosing how the world is drawn: the projection and the centre country. Plain DOM, no game or map logic.
//
// createMapControls() builds one set of controls (a projection select and a "Centre on" button that opens a searchable country list);
// the start card's Map row and the in-game popover each hold one. initMapMenu() is the globe button and its popover.

import { filterCountries } from '../names.js';
import { PROJECTION_IDS, PROJECTION_LABELS, GREENWICH } from '../map-prefs.js';

let uid = 0;

export function createMapControls(doc, { countries, onChange }) {
  const id = `map-ctl-${uid++}`;
  const byId = new Map(countries.map((c) => [c.id, c]));
  let choice = { projection: PROJECTION_IDS[0], centre: null };
  let active = 0; // index of the highlighted row in the picker
  let rows = [];  // [{ id: country id or null, li }]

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

  // Centre on: a button showing the current choice, which opens the picker.
  const centreRow = make('div', 'map-row');
  const centreLabel = make('span', 'map-legend', 'Centre on');
  centreLabel.id = `${id}-centre-label`;
  const centreBtn = make('button', 'map-centre-btn secondary');
  centreBtn.type = 'button';
  centreBtn.setAttribute('aria-haspopup', 'listbox');
  centreBtn.setAttribute('aria-labelledby', `${centreLabel.id} ${id}-centre-btn`);
  centreBtn.id = `${id}-centre-btn`;
  centreBtn.setAttribute('aria-expanded', 'false');
  centreBtn.setAttribute('aria-controls', `${id}-picker`);
  centreRow.append(centreLabel, centreBtn);

  const picker = make('div', 'map-picker');
  picker.id = `${id}-picker`;
  picker.hidden = true;
  const filter = doc.createElement('input');
  filter.type = 'text';
  filter.className = 'map-filter';
  filter.setAttribute('role', 'combobox');
  filter.setAttribute('aria-label', 'Centre country');
  filter.setAttribute('aria-controls', `${id}-list`);
  filter.setAttribute('aria-expanded', 'true');
  filter.setAttribute('aria-autocomplete', 'list');
  filter.placeholder = 'Type to filter';
  filter.autocomplete = 'off';
  filter.autocapitalize = 'off';
  filter.spellcheck = false;
  const list = make('ul', 'map-list');
  list.id = `${id}-list`;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Countries');
  const empty = make('p', 'map-empty', 'No country matches');
  empty.hidden = true;
  picker.append(filter, list, empty);

  root.append(projRow, centreRow, picker);

  const centreText = () => (choice.centre && byId.get(choice.centre)?.name) || GREENWICH;
  const render = () => {
    select.value = choice.projection;
    centreBtn.textContent = centreText();
  };

  function setActive(i) {
    active = Math.max(0, Math.min(rows.length - 1, i));
    rows.forEach((r, k) => { r.li.classList.toggle('active', k === active); r.li.setAttribute('aria-selected', k === active ? 'true' : 'false'); });
    const row = rows[active];
    if (row) { filter.setAttribute('aria-activedescendant', row.li.id); row.li.scrollIntoView?.({ block: 'nearest' }); }
  }

  // "None (Greenwich)" is always the first row; the countries after it are the ones matching the text.
  function fillList() {
    const matches = filterCountries(filter.value, countries);
    const none = !filter.value.trim() ? [null] : [];
    rows = [...none, ...matches].map((c, i) => {
      const li = make('li', c && c.id === choice.centre || (!c && !choice.centre) ? 'current' : '', c ? c.name : `None (${GREENWICH})`);
      li.id = `${id}-opt-${c ? c.id : 'none'}`;
      li.setAttribute('role', 'option');
      li.dataset.id = c ? c.id : '';
      return { id: c ? c.id : null, li };
    });
    list.replaceChildren(...rows.map((r) => r.li));
    empty.hidden = rows.length > 0;
    const cur = rows.findIndex((r) => r.id === choice.centre);
    setActive(filter.value.trim() ? 0 : Math.max(0, cur));
  }

  const controls = {
    el: root,
    get choice() { return { ...choice }; },
    get pickerOpen() { return !picker.hidden; },
    set(next) { choice = { projection: next.projection, centre: next.centre ?? null }; render(); if (!picker.hidden) fillList(); },
    openPicker() {
      picker.hidden = false;
      centreBtn.setAttribute('aria-expanded', 'true');
      filter.value = '';
      fillList();
      filter.focus();
    },
    closePicker({ focus = true } = {}) {
      if (picker.hidden) return;
      picker.hidden = true;
      centreBtn.setAttribute('aria-expanded', 'false');
      filter.removeAttribute('aria-activedescendant');
      if (focus) centreBtn.focus();
    },
    focusFirst() { select.focus(); },
  };

  function pick(centre) {
    choice = { ...choice, centre };
    render();
    controls.closePicker();
    onChange?.({ ...choice });
  }

  select.addEventListener('change', () => {
    choice = { ...choice, projection: select.value };
    onChange?.({ ...choice });
  });
  centreBtn.addEventListener('click', () => (picker.hidden ? controls.openPicker() : controls.closePicker()));
  filter.addEventListener('input', fillList);
  list.addEventListener('click', (e) => {
    const li = e.target.closest?.('li');
    const row = rows.find((r) => r.li === li);
    if (row) pick(row.id);
  });
  // Keys: the picker's Esc closes just the picker. Everything else stays inside the controls: the page's own key handlers (Enter = Next,
  // 1–4 answer, arrows pan, Esc pauses) must not act on a key typed here.
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (picker.hidden) return; // bubbles to the popover, which closes
      controls.closePicker();
      e.stopPropagation();
      return;
    }
    e.stopPropagation();
    if (e.target !== filter) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (rows[active]) pick(rows[active].id); }
  });

  render();
  return controls;
}

// The map button (in the control column) and its popover. `onOpen`/`onClose` let main.js pause and resume the timer.
export function initMapMenu({ countries, onChange, onOpen, onClose }, doc = document) {
  const button = doc.getElementById('map-btn'), popover = doc.getElementById('map-popover');
  const controls = createMapControls(doc, { countries, onChange });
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
      controls.closePicker({ focus: false });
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
