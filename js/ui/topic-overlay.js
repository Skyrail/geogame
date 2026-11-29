// Step 1 of the start flow: "What shall we practise?", three topic tiles and the saved-game strip. Plain DOM, no game or map logic.

import { TOPICS } from '../settings.js';
import { topicTileLine } from '../setup-rows.js';

const ICONS = {
  countries: '<svg viewBox="0 0 32 32" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 11l6-3 6 3 8-3v13l-8 3-6-3-6 3z"/><path d="M12 8v13M18 11v13"/></svg>',
  flags: '<svg viewBox="0 0 32 32" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 28V5"/><path d="M8 6h16l-3.5 5L24 16H8"/></svg>',
  capitals: '<svg viewBox="0 0 32 32" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M5 27h22M8 27V14l8-6 8 6v13M13 27v-7h6v7"/><circle cx="16" cy="15" r="1.6"/></svg>',
};

export function initTopicOverlay(doc = document) {
  const $ = (id) => doc.getElementById(id);
  const root = $('start-overlay'), tilesBox = $('topic-tiles'), strip = $('start-saved-strip'), savedLine = $('start-saved');
  const cont = $('start-continue'), fresh = $('start-new'), statsBtn = $('start-stats');
  let onTopic = null;

  const tiles = new Map();
  for (const t of TOPICS) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'topic-tile';
    b.dataset.topic = t.id;
    const icon = doc.createElement('span');
    icon.className = 'topic-icon';
    icon.innerHTML = ICONS[t.id]; // our own constant markup
    const name = doc.createElement('strong');
    name.className = 'topic-name';
    name.textContent = t.label;
    const blurb = doc.createElement('span');
    blurb.className = 'topic-blurb';
    blurb.textContent = t.blurb;
    const line = doc.createElement('small');
    line.className = 'topic-best';
    b.append(icon, name, blurb, line);
    b.addEventListener('click', () => onTopic?.(t.id));
    tilesBox.append(b);
    tiles.set(t.id, line);
  }

  const fill = (bestOf) => { for (const t of TOPICS) tiles.get(t.id).textContent = topicTileLine(t, (m) => bestOf(m)); };

  return {
    get isOpen() { return !root.hidden; },
    // bestOf(mode) → the standing best for the remembered options, or null. saved: { text } shows the strip with Continue / New game.
    show({ bestOf = () => null, saved = null, onTopic: pick, onStats, onContinue, onNewGame } = {}) {
      onTopic = pick ?? null;
      fill(bestOf);
      strip.hidden = !saved;
      if (saved) savedLine.textContent = saved.text;
      cont.onclick = () => { root.hidden = true; onContinue?.(); };
      fresh.onclick = () => { root.hidden = true; onNewGame?.(); };
      statsBtn.onclick = () => onStats?.();
      root.hidden = false;
      (saved ? cont : tiles.get(TOPICS[0].id).parentElement) && (saved ? cont : tilesBox.firstElementChild).focus();
    },
    // The stats changed under an open overlay (a reset or an import).
    refresh(bestOf) { fill(bestOf); },
    hide() { root.hidden = true; },
    focusStats() { statsBtn.focus(); },
  };
}
