// End screen: a panel docked right, so the map beside it stays usable. Plain DOM, no game or map logic.

import { formatTime } from '../timer.js';
import { buildFlagImg, listFlagProps } from './flag-img.js';
import { plural } from '../util.js';

export const percent = (found, total) => (total ? Math.floor((found / total) * 100) : 0); // 197/198 → 99, not 100
export const sortByName = (items) => [...items].sort((a, b) => a.name.localeCompare(b.name, 'en'));

export function initEndPanel(doc = document) {
  const root = doc.getElementById('end-panel');
  const title = doc.getElementById('ep-title');
  const settingsEl = doc.getElementById('ep-settings');
  const summary = doc.getElementById('ep-summary');
  const lists = doc.getElementById('ep-lists');
  const again = doc.getElementById('ep-again');
  const review = doc.getElementById('ep-review');
  const badge = doc.getElementById('ep-badge');
  const score = doc.getElementById('ep-score'), practice = doc.getElementById('ep-practice'), topics = doc.getElementById('ep-topics'), handle = doc.getElementById('ep-handle');

  // A dt / dd pair. `cls` places it: 'c1' … 'c3' are the three stat boxes (number over label), 'best' a full-width line, 'sr' only for screen readers.
  // The bottom sheet on a narrow screen: drag the handle up for full height (or down to put it back), or tap it to toggle.
  const SHEET = { low: 0.58, high: 0.92 }; // of the screen height
  if (handle) {
    const win = doc.defaultView ?? globalThis;
    const heightNow = () => root.offsetHeight || win.innerHeight * SHEET.low;
    let drag = null;
    handle.addEventListener('pointerdown', (e) => { drag = { y: e.clientY, h: heightNow(), moved: false }; handle.setPointerCapture?.(e.pointerId); });
    handle.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dy = drag.y - e.clientY;
      if (Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) root.style.setProperty('--ep-h', `${Math.min(win.innerHeight * SHEET.high, Math.max(win.innerHeight * 0.3, drag.h + dy))}px`);
    });
    const finish = (e) => {
      if (!drag) return;
      const { moved, h } = drag;
      drag = null;
      const tall = moved ? heightNow() > win.innerHeight * 0.75 || heightNow() > h + 40 : heightNow() < win.innerHeight * 0.75;
      root.style.setProperty('--ep-h', `${win.innerHeight * (tall ? SHEET.high : SHEET.low)}px`);
      handle.setAttribute('aria-expanded', tall ? 'true' : 'false');
    };
    handle.addEventListener('pointerup', finish);
    handle.addEventListener('pointercancel', () => { drag = null; });
    handle.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drag = { y: 0, h: heightNow(), moved: false }; finish(e); } });
  }

  function row(label, value, cls = '') {
    const dt = doc.createElement('dt'), dd = doc.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    dt.className = `ep-l ${cls}`.trim();
    dd.className = `ep-v ${cls}`.trim();
    return [dt, dd];
  }

  // flagFor(id) → a flag url, or null for no flags in this list.
  // `hint`: a short line under the heading when there is something to tap ('Tap to see on the map').
  function section(heading, items, empty, onSelect, flagFor = null, hint = '') {
    const wrap = doc.createElement('section');
    const h = doc.createElement('h3');
    h.textContent = `${heading} (${items.length})`;
    wrap.append(h);
    if (hint && items.length) {
      const p = doc.createElement('p');
      p.className = 'ep-hint';
      p.textContent = hint;
      wrap.append(p);
    }
    if (!items.length) {
      const p = doc.createElement('p');
      p.className = 'ep-empty';
      p.textContent = empty;
      wrap.append(p);
      return wrap;
    }
    const ul = doc.createElement('ul');
    for (const { id, name } of sortByName(items)) {
      const li = doc.createElement('li'), btn = doc.createElement('button');
      btn.type = 'button';
      if (flagFor) btn.append(buildFlagImg(doc, listFlagProps(flagFor(id))));
      btn.append(name);
      btn.dataset.id = id;
      btn.addEventListener('click', () => {
        for (const b of root.querySelectorAll('[aria-current]')) b.removeAttribute('aria-current');
        btn.setAttribute('aria-current', 'true');
        onSelect?.(id);
      });
      li.append(btn);
      ul.append(li);
    }
    wrap.append(ul);
    return wrap;
  }

  const countries = (n) => plural(n, 'country', 'countries');

  return {
    // showFlags + flagUrl(id): a small flag before each missed or shaky country's name. Without them the lists are plain text.
    // newBest: the game set a personal best (a badge by the title). bestText: the standing best, as text, for a Best row (null: none).
    // kind: 'game' | 'review' | 'practice' (titles, and "All cleared!"). shaky: the countries found after a wrong try, listed only when
    // showShaky (more than one try per country). reviewCount: how many countries a review would ask; 0 hides the button.
    showEnd({
      stats, timeMs, endedEarly = false, kind = 'game', missed = [], shaky = [], showShaky = false, unreached = [], reviewCount = 0,
      settingsLine = '', showTime = true, newBest = false, bestText = null, showFlags = false, flagUrl = null, scoreWord = 'found', practiceCount = 0,
    }, { onSelect, onPlayAgain, onReview, onPractice, onTopics } = {}) {
      const isReview = kind === 'review';
      const name = isReview ? 'Review' : kind === 'practice' ? 'Practice' : null;
      title.textContent = name ? (endedEarly ? `${name} ended` : `${name} done!`) : (endedEarly ? 'Game ended' : 'All done!');
      settingsEl.textContent = settingsLine;
      settingsEl.hidden = !settingsLine;
      badge.hidden = !newBest;
      review.hidden = reviewCount < 1;
      review.textContent = isReview ? `Review again (${countries(reviewCount)})` : `Review ${countries(reviewCount)}`;
      review.onclick = () => onReview?.();
      if (score) {
        score.replaceChildren(...['strong', 'span'].map((tag, i) => {
          const e = doc.createElement(tag);
          e.className = i ? 'ep-score-word' : 'ep-score-num';
          e.textContent = i ? scoreWord : `${stats.found} / ${stats.total}`;
          return e;
        }));
      }
      summary.replaceChildren(
        ...row('First try', String(stats.firstTry), 'c1'),
        ...row('Missed', String(stats.missed), 'c2'),
        ...(showTime ? row('Time', formatTime(timeMs), 'c3') : row('Score', `${percent(stats.found, stats.total)}%`, 'c3')),
        ...row('Found', `${stats.found} / ${stats.total} (${percent(stats.found, stats.total)}%)`, 'sr'), // the big score above is for the eye
        ...(bestText ? row('Best', bestText, 'best') : []),
      );
      const flagFor = showFlags && flagUrl ? flagUrl : null;
      const noMissed = endedEarly ? 'None.' : isReview ? 'None. All cleared!' : 'None. Perfect game!';
      const parts = [section('Missed', missed, noMissed, onSelect, flagFor, 'Tap to see on the map')];
      if (showShaky) parts.push(section('Took more than one try', shaky, 'None.', onSelect, flagFor, 'Found, but not first time'));
      if (endedEarly) parts.push(section('Not reached', unreached, 'None.', onSelect));
      lists.replaceChildren(...parts);
      again.onclick = () => onPlayAgain?.();
      if (practice) {
        practice.hidden = practiceCount < 1;
        practice.textContent = `Practise these ${practiceCount}`;
        practice.onclick = () => onPractice?.();
      }
      if (topics) topics.onclick = () => onTopics?.();
      root.hidden = false;
      root.scrollTop = 0;
      doc.body.classList.add('end-open');
      root.style?.removeProperty?.('--ep-h');
      title.focus();
    },
    hideEnd() {
      root.hidden = true;
      doc.body.classList.remove('end-open');
    },
  };
}
