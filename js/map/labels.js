// A country-name overlay for the map (used by Name the flag). One <text> per country in every world copy, constant on-screen
// size, hidden where it would overlap a bigger country's label. The layout is a pure function so it can be tested without a DOM.

import { labelAnchors } from './render.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
export const LABEL_PX = 11;       // on-screen font size
export const CHAR_PX = 6;         // rough width of one character at LABEL_PX, for overlap tests
const PAD_PX = 3;                 // breathing room between labels

// items: [{ id, x, y, size, chars }] in map units (size ranks them: bigger first); unitsPerPx: map units per screen pixel.
// → Set of ids to show: greedy, biggest first, skipping any label whose box overlaps one already placed.
export function layoutLabels(items, unitsPerPx) {
  const shown = new Set();
  if (!Number.isFinite(unitsPerPx) || unitsPerPx <= 0) return shown;
  const placed = [];
  for (const it of [...items].sort((a, b) => b.size - a.size || (a.id < b.id ? -1 : 1))) {
    const cx = it.x / unitsPerPx, cy = it.y / unitsPerPx;
    const hw = (it.chars * CHAR_PX) / 2 + PAD_PX, hh = LABEL_PX * 0.6 + PAD_PX;
    const box = [cx - hw, cy - hh, cx + hw, cy + hh];
    if (placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) continue;
    placed.push(box);
    shown.add(it.id);
  }
  return shown;
}

const states = new WeakMap(); // svg → { items, els: Map id → [text elements], active, outside, upp, shown }

// Adds the (hidden until activated) label groups to every world copy. Call once, after renderMap.
export function renderLabels(svg, countries, projection) {
  const items = labelAnchors(countries, projection).map((a) => ({ ...a, name: countries.find((c) => c.id === a.id).name }));
  const els = new Map();
  const guessEls = new Map(); // id → its texts, once made
  const guessGroups = [];
  for (const world of svg.querySelectorAll('.world')) {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'labels');
    for (const it of items) {
      const t = document.createElementNS(SVG_NS, 'text');
      t.setAttribute('data-id', it.id);
      t.setAttribute('x', Math.round(it.x * 100) / 100);
      t.setAttribute('y', Math.round(it.y * 100) / 100);
      t.textContent = it.name;
      t.style.display = 'none';
      g.append(t);
      if (!els.has(it.id)) els.set(it.id, []);
      els.get(it.id).push(t);
    }
    world.append(g);
    // The guessed-name labels (Name the country): their own group; the texts are made when a country is first named (most games never
    // name more than a few, and 198 × 3 extra hidden texts slowed every re-render).
    const gg = document.createElementNS(SVG_NS, 'g');
    gg.setAttribute('class', 'labels guess-labels');
    guessGroups.push(gg);
    world.append(gg);
  }
  for (const it of items) it.chars = it.name.length;
  const prev = states.get(svg); // rendering again (a new projection): keep what was switched on
  states.set(svg, { items, els, guessEls, guessGroups, guess: prev?.guess ?? new Set(), active: prev?.active ?? false, outside: prev?.outside ?? null, upp: prev?.upp ?? 0, shown: new Set() });
  if (prev) { refresh(svg); showGuesses(svg); }
}

function refresh(svg) {
  const st = states.get(svg);
  if (!st) return;
  const shown = st.active && st.upp > 0
    ? layoutLabels(st.items.filter((it) => !st.outside || st.outside.has(it.id)), st.upp)
    : new Set();
  for (const g of svg.querySelectorAll('.labels')) {
    g.style.fontSize = `${LABEL_PX * st.upp}px`;
    g.style.strokeWidth = `${3 * st.upp}px`;
  }
  for (const [id, list] of st.els) {
    const was = st.shown.has(id), now = shown.has(id);
    if (was === now) continue;
    for (const t of list) t.style.display = now ? '' : 'none';
  }
  st.shown = shown;
}

function showGuesses(svg) {
  const st = states.get(svg);
  if (!st) return;
  for (const id of st.guess) {
    if (st.guessEls.has(id)) continue;
    const it = st.items.find((i) => i.id === id);
    if (!it) continue;
    const list = [];
    for (const gg of st.guessGroups) {
      const t = document.createElementNS(SVG_NS, 'text');
      t.setAttribute('data-id', it.id);
      t.setAttribute('x', Math.round(it.x * 100) / 100);
      t.setAttribute('y', Math.round(it.y * 100) / 100);
      t.textContent = it.name;
      gg.append(t);
      list.push(t);
    }
    st.guessEls.set(id, list);
  }
  for (const [id, list] of st.guessEls) for (const t of list) t.style.display = st.guess.has(id) ? '' : 'none';
}

// Names the wrongly guessed countries on the map (Name the country and Name the capital): `ids` is an array or Set of country ids, or
// null for none. Always shown at the constant label size, whatever the Country names overlay does, and never culled by layoutLabels.
export function setGuessLabels(svg, ids) {
  const st = states.get(svg);
  if (!st) return;
  st.guess = new Set(ids ?? []);
  showGuesses(svg);
}

// Called on every view change.
export function updateLabels(svg, unitsPerPx) {
  const st = states.get(svg);
  if (!st || !Number.isFinite(unitsPerPx) || unitsPerPx <= 0) return;
  st.upp = unitsPerPx;
  for (const g of svg.querySelectorAll('.labels')) { // sized even while the overlay is off: the guessed-name labels need it
    g.style.fontSize = `${LABEL_PX * unitsPerPx}px`;
    g.style.strokeWidth = `${3 * unitsPerPx}px`;
  }
  if (st.active) refresh(svg);
}

export function setLabelsActive(svg, on) {
  const st = states.get(svg);
  if (!st) return;
  st.active = !!on;
  refresh(svg);
}

// idSet: the countries that are in play (labels of the others are hidden and don't take space); null = all.
export function setLabelsOutside(svg, idSet) {
  const st = states.get(svg);
  if (!st) return;
  st.outside = idSet;
  refresh(svg);
}
