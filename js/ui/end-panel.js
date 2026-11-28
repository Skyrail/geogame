// End screen: a panel docked right, so the map beside it stays usable. Plain DOM, no game or map logic.

import { formatTime } from '../timer.js';
import { buildFlagImg, listFlagProps } from './flag-img.js';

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

  function row(label, value) {
    const dt = doc.createElement('dt'), dd = doc.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    return [dt, dd];
  }

  // flagFor(id) → a flag url, or null for no flags in this list.
  function section(heading, items, empty, onSelect, flagFor = null) {
    const wrap = doc.createElement('section');
    const h = doc.createElement('h3');
    h.textContent = `${heading} (${items.length})`;
    wrap.append(h);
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

  const countries = (n) => `${n} ${n === 1 ? 'country' : 'countries'}`;

  return {
    // showFlags + flagUrl(id): a small flag before each missed or shaky country's name. Without them the lists are plain text.
    // newBest: the game set a personal best (a badge by the title). bestText: the standing best, as text, for a Best row (null: none).
    // kind: 'game' | 'review' | 'practice' (titles, and "All cleared!"). shaky: the countries found after a wrong try, listed only when
    // showShaky (more than one try per country). reviewCount: how many countries a review would ask; 0 hides the button.
    showEnd({
      stats, timeMs, endedEarly = false, kind = 'game', missed = [], shaky = [], showShaky = false, unreached = [], reviewCount = 0,
      settingsLine = '', showTime = true, newBest = false, bestText = null, showFlags = false, flagUrl = null,
    }, { onSelect, onPlayAgain, onReview } = {}) {
      const isReview = kind === 'review';
      const name = isReview ? 'Review' : kind === 'practice' ? 'Practice' : null;
      title.textContent = name ? (endedEarly ? `${name} ended` : `${name} done!`) : (endedEarly ? 'Game ended' : 'All done!');
      settingsEl.textContent = settingsLine;
      settingsEl.hidden = !settingsLine;
      badge.hidden = !newBest;
      review.hidden = reviewCount < 1;
      review.textContent = isReview ? `Review again (${countries(reviewCount)})` : `Review ${countries(reviewCount)}`;
      review.onclick = () => onReview?.();
      summary.replaceChildren(
        ...(showTime ? row('Time', formatTime(timeMs)) : []),
        ...row('Found', `${stats.found} / ${stats.total} (${percent(stats.found, stats.total)}%)`),
        ...row('First try', String(stats.firstTry)),
        ...row('Missed', String(stats.missed)),
        ...(bestText ? row('Best', bestText) : []),
      );
      const flagFor = showFlags && flagUrl ? flagUrl : null;
      const noMissed = endedEarly ? 'None.' : isReview ? 'None. All cleared!' : 'None. Perfect game!';
      const parts = [section('Missed', missed, noMissed, onSelect, flagFor)];
      if (showShaky) parts.push(section('Took more than one try', shaky, 'None.', onSelect, flagFor));
      if (endedEarly) parts.push(section('Not reached', unreached, 'None.', onSelect));
      lists.replaceChildren(...parts);
      again.onclick = () => onPlayAgain?.();
      root.hidden = false;
      root.scrollTop = 0;
      doc.body.classList.add('end-open');
      title.focus();
    },
    hideEnd() {
      root.hidden = true;
      doc.body.classList.remove('end-open');
    },
    get open() { return !root.hidden; },
    get width() { return root.hidden ? 0 : root.offsetWidth; },
  };
}
