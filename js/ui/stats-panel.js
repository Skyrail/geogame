// The Stats panel: bests, recent games, most missed, reset. Plain DOM over the start card; no game or storage logic.

import { formatBest, formatDate, weakest, hasAnyStats } from '../stats.js';
import { MODE_OPTIONS, MODE_LABELS } from '../settings.js';
import { buildFlagImg, listFlagProps } from './flag-img.js';

const CONFIRM_MS = 3000;
const BADGES = [['best', 'Best'], ['kind:review', 'Review'], ['kind:practice', 'Practice'], ['endedEarly', 'Ended early']];

// The labels shown beside a recent game: Best, Review, Practice, Ended early.
export function badgesFor(entry) {
  return BADGES.filter(([k]) => (k.startsWith('kind:') ? entry.kind === k.slice(5) : entry[k])).map(([, label]) => label);
}

// getTime: injectable for tests of the confirm timeout. onClose runs when the panel closes (the caller restores focus);
// onReset runs after a confirmed reset (the caller clears the stored stats and returns the fresh stats object).
export function initStatsPanel({ onClose, onReset, onExport } = {}, doc = document) {
  const $ = (id) => doc.getElementById(id);
  const overlay = $('stats-overlay'), bestsEl = $('stats-bests'), recentEl = $('stats-recent'), missedEl = $('stats-missed');
  const modeSelect = $('stats-mode'), resetBtn = $('stats-reset'), closeBtn = $('stats-close');
  const exportAll = $('data-export-all'), exportGame = $('data-export-game');
  let data = null; // { stats, mode, nameOf, flagUrl, hasSavedGame }
  let resetTimer = null;

  const el = (tag, className, text) => {
    const e = doc.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const empty = (text) => { const li = el('li', 'stats-empty', text); return li; };
  const fill = (list, items, emptyText) => list.replaceChildren(...(items.length ? items : [empty(emptyText)]));

  function renderBests({ stats }) {
    const items = Object.values(stats.bests).sort((a, b) => b.date.localeCompare(a.date)).map((b) => {
      const li = el('li', 'stats-row');
      li.append(el('span', 'stats-line', b.line), el('span', 'stats-result', formatBest(b)), el('span', 'stats-date', formatDate(b.date)));
      return li;
    });
    fill(bestsEl, items, 'No bests yet.');
  }

  function renderRecent({ stats }) {
    const items = stats.history.map((h) => {
      const li = el('li', 'stats-row');
      const badges = el('span', 'stats-badges');
      for (const b of badgesFor(h)) badges.append(el('span', 'stats-badge', b));
      li.append(el('span', 'stats-line', h.line), el('span', 'stats-result', formatBest(h)), el('span', 'stats-date', formatDate(h.date)), badges);
      return li;
    });
    fill(recentEl, items, 'No games yet.');
  }

  function renderMissed({ stats, nameOf, flagUrl }) {
    const mode = modeSelect.value;
    const world = Object.keys(stats.countries[mode] ?? {});
    const items = weakest(stats, mode, world, undefined, (id) => nameOf(id, mode)).map((w) => {
      const li = el('li', 'stats-row');
      const name = el('span', 'stats-line');
      if (flagUrl) name.append(buildFlagImg(doc, listFlagProps(flagUrl(w.id))));
      name.append(nameOf(w.id, mode));
      li.append(name, el('span', 'stats-result', `missed ${w.missed} of ${w.seen}${w.shaky ? ` · shaky ${w.shaky}` : ''}`));
      return li;
    });
    fill(missedEl, items, 'Nothing missed yet.');
  }

  function render() {
    renderBests(data);
    renderRecent(data);
    renderMissed(data);
    resetBtn.disabled = !hasAnyStats(data.stats);   // nothing to reset
    exportGame.disabled = !data.hasSavedGame;        // nothing saved to export
  }

  function fillModes(mode) {
    modeSelect.replaceChildren(...MODE_OPTIONS.map((m) => {
      const o = doc.createElement('option');
      o.value = m;
      o.textContent = MODE_LABELS[m];
      return o;
    }));
    modeSelect.value = mode;
  }

  const clearConfirm = () => {
    clearTimeout(resetTimer);
    resetTimer = null;
    resetBtn.textContent = 'Reset stats';
    resetBtn.classList.remove('confirm');
  };

  const panel = {
    get isOpen() { return !overlay.hidden; },
    // data: { stats, mode (the Most missed mode to show first), nameOf(id, mode) (the capital in the capital modes), flagUrl(id) | null,
//   hasSavedGame (enables Export saved game) }
    open(d) {
      data = d;
      fillModes(d.mode);
      render();
      clearConfirm();
      overlay.hidden = false;
      closeBtn.focus();
    },
    close() {
      if (overlay.hidden) return;
      clearConfirm();
      overlay.hidden = true;
      onClose?.();
    },
  };

  exportAll.addEventListener('click', () => onExport?.('everything'));
  exportGame.addEventListener('click', () => { if (!exportGame.disabled) onExport?.('game'); });
  modeSelect.addEventListener('change', () => data && renderMissed(data));
  closeBtn.addEventListener('click', () => panel.close());
  overlay.addEventListener('click', (e) => { if (e.target === overlay) panel.close(); });
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.isOpen) { e.stopPropagation(); panel.close(); }
  });
  // Two clicks, like the pause menu: Reset stats → Really reset? (back after about 3 s).
  resetBtn.addEventListener('click', () => {
    if (resetBtn.disabled) return;
    if (resetTimer === null) {
      resetBtn.textContent = 'Really reset?';
      resetBtn.classList.add('confirm');
      resetTimer = setTimeout(clearConfirm, CONFIRM_MS);
      return;
    }
    clearConfirm();
    data = { ...data, stats: onReset?.() ?? data.stats };
    render();
  });
  return panel;
}
