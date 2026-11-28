// The Stats panel: bests, recent games, most missed, reset. Plain DOM over the start card; no game or storage logic.

import { formatBest, formatDate, weakest, hasAnyStats } from '../stats.js';
import { MODE_OPTIONS, MODE_LABELS } from '../settings.js';
import { buildFlagImg, listFlagProps } from './flag-img.js';
import { MAX_IMPORT_BYTES, MSG_TOO_BIG } from '../transfer.js';

const CONFIRM_MS = 3000;
const BADGES = [['best', 'Best'], ['kind:review', 'Review'], ['kind:practice', 'Practice'], ['endedEarly', 'Ended early']];

// The labels shown beside a recent game: Best, Review, Practice, Ended early.
export function badgesFor(entry) {
  return BADGES.filter(([k]) => (k.startsWith('kind:') ? entry.kind === k.slice(5) : entry[k])).map(([, label]) => label);
}

// getTime: injectable for tests of the confirm timeout. onClose runs when the panel closes (the caller restores focus);
// onReset runs after a confirmed reset (the caller clears the stored stats and returns the fresh stats object).
// Import is a conversation with the caller:
//   onPrepareImport(text) → { ok: false, error } or { ok: true, lines (what the file holds), left (what was dropped), exportedAt,
//     statsConflict (the file has stats and this browser already has some), game: { file, here } | null (here: a saved game exists) }
//   onApplyImport({ stats: 'merge' | 'replace' | undefined, game: 'replace' | 'keep' | undefined })
//     → { ok: true, message, stats, hasSavedGame } or { ok: false, error }
export function initStatsPanel({ onClose, onReset, onExport, onPrepareImport, onApplyImport } = {}, doc = document) {
  const $ = (id) => doc.getElementById(id);
  const overlay = $('stats-overlay'), bestsEl = $('stats-bests'), recentEl = $('stats-recent'), missedEl = $('stats-missed');
  const modeSelect = $('stats-mode'), resetBtn = $('stats-reset'), closeBtn = $('stats-close');
  const exportAll = $('data-export-all'), exportGame = $('data-export-game');
  const importBtn = $('data-load'), fileInput = $('data-file'), mainEl = $('data-main'), card = $('data-import-card');
  const summary = $('data-summary'), leftEl = $('data-left'), choicesEl = $('data-choices'), goBtn = $('data-import-go'), cancelBtn = $('data-cancel');
  const message = $('data-message');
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

  const showMessage = (text, isError = false) => {
    message.textContent = text;
    message.hidden = !text;
    message.dataset.kind = isError ? 'error' : 'ok';
  };

  // --- Import: the summary card, its choices and the two-click confirms ---
  let choice = {};          // { stats?, game? }: what the player has picked
  let required = [];        // the choice groups this file needs: 'stats' and/or 'game'
  let buttons = [];         // every option button on the card
  const confirmTimers = new Set();
  const clearConfirms = () => { for (const t of confirmTimers) clearTimeout(t); confirmTimers.clear(); };

  const closeCard = () => {
    clearConfirms();
    card.hidden = true;
    mainEl.hidden = false;
    choice = {};
    required = [];
    buttons = [];
  };

  function apply() {
    const res = onApplyImport?.({ ...choice }) ?? { ok: false, error: "Couldn't import that file" };
    closeCard();
    if (res.ok) {
      data = { ...data, stats: res.stats ?? data.stats, hasSavedGame: res.hasSavedGame ?? data.hasSavedGame };
      render();
      showMessage(res.message);
    } else {
      showMessage(res.error, true);
    }
  }

  // One option button of a choice group. `confirm`: a destructive option needs a second click within 3 s ("Really replace?").
  function optionButton(group, value, label, confirm) {
    const b = el('button', 'secondary', label);
    b.type = 'button';
    b.setAttribute('aria-pressed', 'false');
    b.dataset.value = value;
    b.addEventListener('click', () => {
      if (confirm && b.textContent === label) {
        b.textContent = 'Really replace?';
        b.classList.add('confirm');
        const t = setTimeout(() => { confirmTimers.delete(t); b.textContent = label; b.classList.remove('confirm'); }, CONFIRM_MS);
        confirmTimers.add(t);
        return;
      }
      clearConfirms();
      b.textContent = label;
      b.classList.remove('confirm');
      choice[group] = value;
      for (const other of buttons.filter((x) => x.dataset.group === group)) other.setAttribute('aria-pressed', String(other === b));
      if (required.length === 1) apply(); // the only choice: making it imports
      else goBtn.disabled = !required.every((g) => choice[g]);
    });
    b.dataset.group = group;
    buttons.push(b);
    return b;
  }

  function openCard(plan) {
    closeCard();
    const lines = plan.lines.map((t) => el('li', 'stats-row', t));
    if (plan.exportedAt) lines.push(el('li', 'stats-row', `Exported ${formatDate(plan.exportedAt)}`));
    summary.replaceChildren(...lines);
    leftEl.textContent = plan.left?.length ? `Left out: ${plan.left.join('; ')}` : '';
    leftEl.hidden = !plan.left?.length;
    const groups = [];
    if (plan.statsConflict) {
      const g = el('div', 'stats-choice');
      g.append(el('p', 'stats-note', 'This browser already has stats. Merge adds the counts to yours; Replace overwrites them.'),
        optionButton('stats', 'merge', 'Merge'), optionButton('stats', 'replace', 'Replace', true));
      groups.push(g);
    }
    if (plan.game?.here) {
      const g = el('div', 'stats-choice');
      g.append(el('p', 'stats-note', `Replace ${plan.game.here} (saved here) with ${plan.game.file} (from the file)?`),
        optionButton('game', 'replace', 'Replace saved game', true), optionButton('game', 'keep', 'Keep my saved game'));
      groups.push(g);
    }
    required = [plan.statsConflict ? 'stats' : null, plan.game?.here ? 'game' : null].filter(Boolean);
    choicesEl.replaceChildren(...groups);
    goBtn.hidden = required.length === 1;  // with one choice, the choice itself imports
    goBtn.disabled = required.length > 0;
    mainEl.hidden = true;
    card.hidden = false;
    showMessage('');
    (required.length === 0 ? goBtn : buttons[0] ?? cancelBtn).focus();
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
      closeCard();
      showMessage('');
      overlay.hidden = false;
      closeBtn.focus();
    },
    close() {
      if (overlay.hidden) return;
      clearConfirm();
      closeCard();
      overlay.hidden = true;
      onClose?.();
    },
  };

  importBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = ''; // so choosing the same file again fires change again
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) return showMessage(MSG_TOO_BIG, true);
    let text;
    try { text = await file.text(); } catch { return showMessage("Couldn't read that file", true); }
    const plan = onPrepareImport?.(text);
    if (!plan?.ok) return showMessage(plan?.error ?? "Couldn't import that file", true);
    openCard(plan);
  });
  goBtn.addEventListener('click', () => { if (!goBtn.disabled) apply(); });
  cancelBtn.addEventListener('click', () => { closeCard(); importBtn.focus(); });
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
