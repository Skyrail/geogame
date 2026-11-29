// Explore's controls (M22): a Back chip at the top left, an options button among the map buttons (Region, Country names and Capital dots in one
// small menu), and a dock at the bottom that holds only the country card, so nothing covers the map until a country is selected. Plain DOM,
// no game or map logic: main.js decides what a click or a toggle does.

import { normaliseExplorePrefs } from '../explore.js';
import { regionLabel } from '../regions.js';
import { regionChoices } from './game-panel.js';
import { buildFlagImg, answerFlagProps } from './flag-img.js';

export const EXPLORE_TOGGLES = [['names', 'Country names'], ['capitals', 'Capital dots']];
export const playLabel = (regionId) => `Play ${regionLabel(regionId)}`;

export function initExploreDock(doc = document, win = window) {
  const $ = (id) => doc.getElementById(id);
  const root = $('explore-dock'), menu = $('explore-menu'), cardBox = $('explore-card'), back = $('explore-back'), top = $('explore-top'), btn = $('explore-btn');
  const make = (tag, className, text) => { const e = doc.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };

  let prefs = normaliseExplorePrefs(null);
  let total = 0, regionOpts = [];
  let cb = {};
  let active = false;     // Explore is up (the chip and the options button show)
  let menuOpen = false;
  let cardOpen = false;

  // --- the options menu: Region, Country names, Capital dots ---
  function buildMenu() {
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
    const sets = EXPLORE_TOGGLES.map(([key, legend]) => {
      const set = doc.createElement('fieldset');
      set.append(make('legend', '', legend));
      const seg = make('div', 'seg');
      for (const [value, text] of [['on', 'On'], ['off', 'Off']]) {
        const l = doc.createElement('label');
        const input = doc.createElement('input');
        Object.assign(input, { type: 'radio', name: `explore-${key}`, value, checked: value === (prefs[key] ? 'on' : 'off') });
        input.addEventListener('change', () => change({ [key]: value === 'on' }));
        l.append(input, make('span', '', text));
        seg.append(l);
      }
      set.append(seg);
      return set;
    });
    return [wrap, ...sets];
  }

  function place() {
    const a = btn.getBoundingClientRect();
    menu.style.top = `${Math.max(8, Math.round(a.top))}px`;
    menu.style.right = `${Math.round(win.innerWidth - a.left + 8)}px`;
    menu.style.maxWidth = `${Math.max(200, Math.round(a.left - 16))}px`;
  }
  function openMenu() {
    menuOpen = true;
    menu.replaceChildren(...buildMenu());
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    place();
    menu.querySelector('select')?.focus();
  }
  function closeMenu({ focus = true } = {}) {
    if (!menuOpen) return;
    menuOpen = false;
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    if (focus) btn.focus();
  }
  btn.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));

  function change(partial) {
    const before = prefs;
    prefs = normaliseExplorePrefs({ ...prefs, ...partial });
    cb.onChange?.(prefs, before);
  }

  // --- the card ---
  function closeCard({ notify = true } = {}) {
    if (!cardOpen) return;
    cardOpen = false;
    cardBox.hidden = true;
    cardBox.replaceChildren();
    root.hidden = true;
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
    root.hidden = false;
    cardOpen = true;
  }

  doc.addEventListener('keydown', (e) => { // Esc: the menu, then the card, then Back
    if (e.key !== 'Escape' || !active) return;
    e.stopPropagation();
    if (menuOpen) closeMenu();
    else if (cardOpen) closeCard();
    else cb.onBack?.();
  }, true);
  doc.addEventListener('pointerdown', (e) => { if (menuOpen && !menu.contains(e.target) && !e.target.closest?.('#explore-btn')) closeMenu({ focus: false }); });
  win.addEventListener('resize', () => { if (menuOpen) place(); });
  back.addEventListener('click', () => cb.onBack?.());

  return {
    get isOpen() { return active; },
    get height() { return root.hidden ? 0 : root.offsetHeight; }, // the card's dock, which covers the map only while a card is open
    get width() { return root.hidden ? 0 : root.offsetWidth; },
    get prefs() { return prefs; },
    get cardOpen() { return cardOpen; },
    // Starts Explore with the remembered prefs. Callbacks: onChange(prefs, before), onBack, onCardClose, onNearby(id), onPlay(regionId).
    open({ prefs: p, totalCountries = 0, regionOptions = [], onChange, onBack, onCardClose, onNearby, onPlay } = {}) {
      prefs = normaliseExplorePrefs(p);
      total = totalCountries;
      regionOpts = regionOptions;
      cb = { onChange, onBack, onCardClose, onNearby, onPlay };
      active = true;
      menuOpen = false;
      menu.hidden = true;
      closeCard({ notify: false });
      top.hidden = false;
      btn.hidden = false;
      btn.setAttribute('aria-expanded', 'false');
      back.focus();
    },
    close() { closeMenu({ focus: false }); closeCard({ notify: false }); active = false; top.hidden = true; btn.hidden = true; },
    showCard,
    closeCard: () => closeCard({ notify: false }),
    closeMenu,
    focusCard() { cardBox.querySelector('.ex-name')?.focus(); },
  };
}
