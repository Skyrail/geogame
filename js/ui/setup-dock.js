// Step 2 of the start flow: the dock at the bottom with the topic's ways to play, a short list of settings rows (each opens a small
// menu above the dock) and Play. Plain DOM, no game or map logic.

import { DEFAULT_SETTINGS, TRIES_OPTIONS, COUNT_OPTIONS, COUNTDOWN_OPTIONS, LEVEL_OPTIONS, LEVEL_LABELS, LEVEL_DESCRIPTIONS, ORDER_LABELS, ORDER_NOTE, normaliseSettings, topicById, topicOf } from '../settings.js';
import { dockRows, ROW_LABELS, rowValue } from '../setup-rows.js';
import { settingsRows, regionChoices, bestLine } from './game-panel.js';

const onOff = (key, legend) => ({ key, legend, choices: [['on', 'On'], ['off', 'Off']], parse: (v) => v === 'on', value: (v) => (v ? 'on' : 'off') });
// Which option fieldsets each row's menu holds (legends are the names the player sees).
const FIELDS = {
  count: [{ key: 'count', legend: 'Countries', choices: COUNT_OPTIONS.map((v) => [v === null ? 'all' : String(v), v === null ? 'All' : String(v)]), parse: (v) => (v === 'all' ? null : Number(v)), value: (v) => (v === null ? 'all' : String(v)) }],
  maxTries: [{ key: 'maxTries', legend: 'Tries', choices: TRIES_OPTIONS.map((v) => [String(v), String(v)]), parse: Number, value: String }],
  level: [{ key: 'level', legend: 'Difficulty', choices: LEVEL_OPTIONS.map((v) => [v, LEVEL_LABELS[v]]), parse: (v) => v, value: (v) => v, desc: true }],
  order: [{ key: 'anyOrder', legend: 'Order', choices: [['game', ORDER_LABELS.game], ['you', ORDER_LABELS.you]], parse: (v) => v === 'you', value: (v) => (v ? 'you' : 'game'), note: ORDER_NOTE }],
  clock: [
    onOff('timer', 'Timer'),
    { key: 'countdown', legend: 'Time per country', choices: COUNTDOWN_OPTIONS.map((v) => [String(v), v === 0 ? 'Off' : `${v} s`]), parse: Number, value: String, when: (r) => r.countdown },
  ],
  help: [
    { ...onOff('showFlags', 'Flags beside answers'), when: (r) => r.flags },
    { ...onOff('showNames', 'Country names on map'), when: (r) => r.names },
    { ...onOff('flagHint', 'Flag hint'), when: (r) => r.flagHint },
  ],
};

export function initSetupDock(doc = document, win = window) {
  const $ = (id) => doc.getElementById(id);
  const root = $('setup-dock'), title = $('setup-title'), back = $('setup-back'), modesBox = $('setup-modes'), bestEl = $('start-best');
  const rowsBox = $('setup-rows'), menu = $('setup-menu'), play = $('start-play'), practice = $('start-practice');
  const make = (tag, className, text) => { const e = doc.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };

  let settings = DEFAULT_SETTINGS, topic = topicById('countries');
  let total = 0, counts = new Map(), regionOpts = [], bests = {}, weakCount = () => 0;
  let cb = {};
  let openRow = null; // the row key whose menu is open
  const rowButtons = new Map();

  const pool = () => counts.get(settings.region) ?? total;

  function renderTop() {
    title.textContent = topic.label;
    modesBox.replaceChildren(...topic.modes.map(({ mode, short, blurb }) => {
      const label = make('label', 'mode-opt');
      const input = doc.createElement('input');
      Object.assign(input, { type: 'radio', name: 'opt-mode', value: mode, id: `opt-mode-${mode}`, checked: mode === settings.mode });
      const body = make('span', 'mode-body');
      body.append(make('strong', '', short), make('small', '', blurb));
      label.append(input, body);
      return label;
    }));
    renderRows();
    renderBestAndPractice();
  }

  function renderBestAndPractice() {
    bestEl.textContent = bestLine(bests, settings, pool());
    const weak = weakCount(settings);
    practice.hidden = weak < 1;
    practice.textContent = `Practise your weakest ${weak}`;
  }

  function renderRows() {
    rowButtons.clear();
    rowsBox.replaceChildren(...dockRows(settings.mode, settings.anyOrder).map((key) => {
      const b = make('button', 'setup-row');
      b.type = 'button';
      b.dataset.row = key;
      b.setAttribute('aria-haspopup', 'dialog');
      b.setAttribute('aria-expanded', key === openRow ? 'true' : 'false');
      b.append(make('span', 'row-label', ROW_LABELS[key]), make('span', 'row-value', rowValue(key, settings, { counts, total })), make('span', 'row-chev', '›'));
      b.addEventListener('click', () => (openRow === key ? closeMenu() : openMenu(key, b)));
      rowButtons.set(key, b);
      return b;
    }));
  }

  // --- the menu above the dock ---
  function fieldset(g, desc) {
    const set = doc.createElement('fieldset');
    set.append(make('legend', '', g.legend));
    const seg = make('div', 'seg');
    for (const [value, text] of g.choices) {
      const label = doc.createElement('label');
      const input = doc.createElement('input');
      Object.assign(input, { type: 'radio', name: `opt-${g.key}`, value, checked: value === g.value(settings[g.key]) });
      input.addEventListener('change', () => change({ [g.key]: g.parse(value) }));
      label.append(input, make('span', '', text));
      seg.append(label);
    }
    set.append(seg);
    if (g.desc) set.append(desc);
    if (g.note) set.append(make('p', 'opt-desc', g.note));
    return set;
  }

  function buildMenu(key) {
    const r = settingsRows(settings.mode, settings.anyOrder);
    if (key === 'region') {
      const wrap = make('div', 'menu-field');
      const label = make('label', '', 'Region');
      const select = doc.createElement('select');
      select.id = 'opt-region';
      label.htmlFor = select.id;
      select.replaceChildren(...regionChoices(regionOpts, total).map((g) => {
        const mk = (o) => new Option(o.text, o.value);
        if (!g.label) return mk(g.options[0]);
        const og = doc.createElement('optgroup');
        og.label = g.label;
        og.append(...g.options.map(mk));
        return og;
      }));
      select.value = settings.region ?? '';
      select.addEventListener('change', () => change({ region: select.value || null }));
      wrap.append(label, select);
      return [wrap];
    }
    const desc = make('p', 'opt-desc');
    const level = () => { desc.textContent = LEVEL_DESCRIPTIONS[settings.mode]?.[settings.level] ?? LEVEL_DESCRIPTIONS.name[settings.level]; };
    level();
    menuUpdaters = [level];
    return FIELDS[key].filter((g) => !g.when || g.when(r)).map((g) => fieldset(g, desc));
  }
  let menuUpdaters = [];

  function openMenu(key, anchor) {
    openRow = key;
    menu.replaceChildren(...buildMenu(key));
    menu.setAttribute('aria-label', ROW_LABELS[key]);
    menu.hidden = false;
    for (const [k, b] of rowButtons) b.setAttribute('aria-expanded', k === key ? 'true' : 'false');
    place(anchor);
    menu.querySelector('input:checked, select')?.focus();
  }
  function place(anchor) {
    const d = root.getBoundingClientRect(), a = anchor.getBoundingClientRect();
    menu.style.bottom = `${Math.round(win.innerHeight - d.top + 8)}px`;
    const w = menu.offsetWidth;
    menu.style.left = `${Math.round(Math.max(8, Math.min(a.left, win.innerWidth - w - 8)))}px`;
  }
  function closeMenu({ focus = true } = {}) {
    if (openRow === null) return;
    const key = openRow;
    openRow = null;
    menu.hidden = true;
    for (const b of rowButtons.values()) b.setAttribute('aria-expanded', 'false');
    if (focus) rowButtons.get(key)?.focus();
  }

  // A setting changed: the rows and the best line follow; a mode change redraws the rows the new mode has.
  function change(partial) {
    const before = settings;
    settings = normaliseSettings({ ...settings, ...partial });
    if (settings.mode !== before.mode) { closeMenu({ focus: false }); renderRows(); renderBestAndPractice(); } // the radios stay (keyboard focus is on one)
    else { renderRows(); renderBestAndPractice(); for (const u of menuUpdaters) u(); }
    cb.onChange?.(settings, before);
  }

  modesBox.addEventListener('change', (e) => { if (e.target.name === 'opt-mode') change({ mode: e.target.value }); });

  // Esc closes the menu, then goes back to the topics; a click or tap anywhere else closes the menu.
  doc.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || root.hidden) return;
    if ($('stats-overlay') && !$('stats-overlay').hidden) return;
    e.stopPropagation();
    if (openRow !== null) closeMenu();
    else cb.onBack?.();
  }, true);
  doc.addEventListener('pointerdown', (e) => { if (openRow !== null && !menu.contains(e.target) && !e.target.closest?.('.setup-row')) closeMenu({ focus: false }); });
  win.addEventListener('resize', () => { if (openRow !== null) place(rowButtons.get(openRow)); });
  back.addEventListener('click', () => cb.onBack?.());
  play.addEventListener('click', () => cb.onPlay?.());
  practice.addEventListener('click', () => cb.onPractice?.());

  return {
    get isOpen() { return !root.hidden; },
    get height() { return root.hidden ? 0 : root.offsetHeight; },
    get width() { return root.hidden ? 0 : root.offsetWidth; },
    get settings() { return settings; },
    // Opens the dock for a topic with the remembered `settings` (whose mode is one of the topic's).
    open({ topic: t, settings: s, totalCountries = 0, regionOptions = [], bests: standing = {}, practiceCount = () => 0, onChange, onBack, onPlay, onPractice } = {}) {
      topic = topicById(t);
      settings = normaliseSettings(s);
      total = totalCountries;
      regionOpts = regionOptions;
      counts = new Map(regionOptions.map((o) => [o.id, o.count]));
      bests = standing;
      weakCount = practiceCount;
      cb = { onChange, onBack, onPlay, onPractice };
      openRow = null;
      menu.hidden = true;
      renderTop();
      root.hidden = false;
      play.focus();
    },
    close() { closeMenu({ focus: false }); root.hidden = true; },
    refresh({ bests: standing, practiceCount }) { bests = standing; weakCount = practiceCount; if (!root.hidden) renderBestAndPractice(); },
    // The settings were changed from outside (an import): redraw.
    set(s) { settings = normaliseSettings(s); topic = topicOf(settings.mode); if (!root.hidden) renderTop(); },
  };
}
