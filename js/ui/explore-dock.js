// The Explore dock (M22): Back, the title, three rows (Region, Country names, Capital dots) that open small menus above the dock, and
// the country card once a country is selected. Plain DOM, no game or map logic: main.js decides what a click or a toggle does.

import { normaliseExplorePrefs } from '../explore.js';
import { regionLabel } from '../regions.js';
import { regionChoices } from './game-panel.js';
import { buildFlagImg, answerFlagProps } from './flag-img.js';

export const EXPLORE_ROWS = [['region', 'Region'], ['names', 'Country names'], ['capitals', 'Capital dots']];
// A row's value as shown beside its label.
export function exploreRowValue(key, prefs) {
  if (key === 'region') return regionLabel(prefs.region);
  return prefs[key] ? 'On' : 'Off';
}
export const playLabel = (regionId) => `Play ${regionLabel(regionId)}`;

export function initExploreDock(doc = document, win = window) {
  const $ = (id) => doc.getElementById(id);
  const root = $('explore-dock'), rowsBox = $('explore-rows'), menu = $('explore-menu'), cardBox = $('explore-card'), back = $('explore-back');
  const make = (tag, className, text) => { const e = doc.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };

  let prefs = normaliseExplorePrefs(null);
  let total = 0, regionOpts = [];
  let cb = {};
  let openRow = null;
  let cardOpen = false;
  const rowButtons = new Map();

  function renderRows() {
    rowButtons.clear();
    rowsBox.replaceChildren(...EXPLORE_ROWS.map(([key, label]) => {
      const b = make('button', 'setup-row');
      b.type = 'button';
      b.dataset.row = key;
      b.setAttribute('aria-haspopup', 'dialog');
      b.setAttribute('aria-expanded', key === openRow ? 'true' : 'false');
      b.append(make('span', 'row-label', label), make('span', 'row-value', exploreRowValue(key, prefs)), make('span', 'row-chev', '›'));
      b.addEventListener('click', () => (openRow === key ? closeMenu() : openMenu(key, b)));
      rowButtons.set(key, b);
      return b;
    }));
  }

  function buildMenu(key) {
    if (key === 'region') {
      const wrap = make('div', 'menu-field');
      const label = make('label', '', 'Region');
      const select = doc.createElement('select');
      select.id = 'explore-region';
      label.htmlFor = select.id;
      select.replaceChildren(...regionChoices(regionOpts, total).map((g) => {
        const mk = (o) => new Option(o.text, o.value);
        if (!g.label) return mk(g.options[0]);
        const og = doc.createElement('optgroup');
        og.label = g.label;
        og.append(...g.options.map(mk));
        return og;
      }));
      select.value = prefs.region ?? '';
      select.addEventListener('change', () => change({ region: select.value || null }));
      wrap.append(label, select);
      return [wrap];
    }
    const set = doc.createElement('fieldset');
    set.append(make('legend', '', EXPLORE_ROWS.find(([k]) => k === key)[1]));
    const seg = make('div', 'seg');
    for (const [value, text] of [['on', 'On'], ['off', 'Off']]) {
      const label = doc.createElement('label');
      const input = doc.createElement('input');
      Object.assign(input, { type: 'radio', name: `explore-${key}`, value, checked: value === (prefs[key] ? 'on' : 'off') });
      input.addEventListener('change', () => change({ [key]: value === 'on' }));
      label.append(input, make('span', '', text));
      seg.append(label);
    }
    set.append(seg);
    return [set];
  }

  function openMenu(key, anchor) {
    openRow = key;
    menu.replaceChildren(...buildMenu(key));
    menu.setAttribute('aria-label', EXPLORE_ROWS.find(([k]) => k === key)[1]);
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

  function change(partial) {
    const before = prefs;
    prefs = normaliseExplorePrefs({ ...prefs, ...partial });
    renderRows();
    cb.onChange?.(prefs, before);
  }

  // --- the card ---
  function closeCard({ notify = true } = {}) {
    if (!cardOpen) return;
    cardOpen = false;
    cardBox.hidden = true;
    cardBox.replaceChildren();
    root.classList.remove('has-card');
    if (notify) cb.onCardClose?.();
  }

  // card: exploreCard(...) data; flagUrl: the flag file's url. Nearby countries are buttons.
  function showCard(card, flagUrl) {
    const head = make('div', 'ex-head');
    const flag = buildFlagImg(doc, { ...answerFlagProps(flagUrl, card.name), className: 'ex-flag' });
    const title = make('h3', 'ex-name', card.name);
    title.tabIndex = -1;
    const close = make('button', 'ex-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => closeCard());
    head.append(flag, title, close);

    const facts = make('dl', 'ex-facts');
    const fact = (label, ...value) => { const dd = make('dd'); dd.append(...value); facts.append(make('dt', '', label), dd); return dd; };
    if (card.altNames.length) fact('Also called', card.altNames.join(', '));
    if (card.capital) fact('Capital', card.capital);
    if (card.regionLine) fact('Region', card.regionLine);
    if (card.nearby.length) {
      const dd = fact('Nearby');
      dd.className = 'ex-nearby';
      for (const n of card.nearby) {
        const b = make('button', 'ex-chip', n.name);
        b.type = 'button';
        b.dataset.id = n.id;
        b.addEventListener('click', () => cb.onNearby?.(n.id));
        dd.append(b);
      }
    }
    const kids = [head, facts];
    if (card.regionId) {
      const play = make('button', 'btn-primary ex-play', playLabel(card.regionId));
      play.type = 'button';
      play.addEventListener('click', () => cb.onPlay?.(card.regionId));
      kids.push(play);
    }
    cardBox.replaceChildren(...kids);
    cardBox.hidden = false;
    cardOpen = true;
    root.classList.add('has-card');
  }

  doc.addEventListener('keydown', (e) => { // Esc: the menu, then the card, then Back
    if (e.key !== 'Escape' || root.hidden) return;
    e.stopPropagation();
    if (openRow !== null) closeMenu();
    else if (cardOpen) closeCard();
    else cb.onBack?.();
  }, true);
  doc.addEventListener('pointerdown', (e) => { if (openRow !== null && !menu.contains(e.target) && !e.target.closest?.('.setup-row')) closeMenu({ focus: false }); });
  win.addEventListener('resize', () => { if (openRow !== null) place(rowButtons.get(openRow)); });
  back.addEventListener('click', () => cb.onBack?.());

  return {
    get isOpen() { return !root.hidden; },
    get height() { return root.hidden ? 0 : root.offsetHeight; },
    get width() { return root.hidden ? 0 : root.offsetWidth; },
    get prefs() { return prefs; },
    get cardOpen() { return cardOpen; },
    // Opens the dock with the remembered Explore prefs. Callbacks: onChange(prefs, before), onBack, onCardClose, onNearby(id), onPlay(regionId).
    open({ prefs: p, totalCountries = 0, regionOptions = [], onChange, onBack, onCardClose, onNearby, onPlay } = {}) {
      prefs = normaliseExplorePrefs(p);
      total = totalCountries;
      regionOpts = regionOptions;
      cb = { onChange, onBack, onCardClose, onNearby, onPlay };
      openRow = null;
      menu.hidden = true;
      closeCard({ notify: false });
      renderRows();
      root.hidden = false;
      back.focus();
    },
    close() { closeMenu({ focus: false }); closeCard({ notify: false }); root.hidden = true; },
    showCard,
    closeCard: () => closeCard({ notify: false }),
    closeMenu,
    focusCard() { cardBox.querySelector('.ex-name')?.focus(); },
  };
}
