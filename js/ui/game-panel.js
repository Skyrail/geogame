// Game panel and start overlay. Plain DOM setters, no game or map logic.

import { formatTime } from '../timer.js';

const END_CONFIRM_MS = 3000;

export function formatKm(km) {
  if (km == null) return 'Not that one';
  if (km < 1) return 'under 1 km out';
  return `${Math.round(km).toLocaleString('en-GB')} km out`;
}

// '87 / 198 found · 4 missed', plus ' · 12:34' when a time is given.
export function formatStats({ found, missed, total }, ms) {
  const counts = `${found} / ${total} found · ${missed} missed`;
  return ms == null ? counts : `${counts} · ${formatTime(ms)}`;
}

export function initGamePanel(doc = document) {
  const $ = (id) => doc.getElementById(id);
  const panel = $('game-panel'), overlay = $('start-overlay');
  const prompt = $('gp-prompt'), tries = $('gp-tries'), hint = $('gp-hint'), message = $('gp-message');
  const counts = $('gp-counts'), time = $('gp-time');
  const skip = $('gp-skip'), next = $('gp-next'), end = $('gp-end');
  const play = $('start-play'), cont = $('start-continue'), fresh = $('start-new');
  const intro = $('start-intro'), savedLine = $('start-saved');
  let onNext = null;
  let onEndGame = null;
  let endTimer = 0;

  // Enter triggers Next from anywhere (a focused Next button already does it natively).
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && onNext && !next.hidden && doc.activeElement !== next) {
      e.preventDefault();
      next.click();
    }
  });
  next.addEventListener('click', () => onNext?.());

  // End game: two-step inline confirm, no browser dialogs.
  function resetEnd() {
    clearTimeout(endTimer);
    endTimer = 0;
    end.textContent = 'End game';
    end.classList.remove('confirm');
  }
  end.addEventListener('click', () => {
    if (!endTimer) {
      end.textContent = 'Sure? End game';
      end.classList.add('confirm');
      endTimer = setTimeout(resetEnd, END_CONFIRM_MS);
      return;
    }
    resetEnd();
    onEndGame?.();
  });

  function closeOverlay(fn) {
    return () => {
      overlay.hidden = true;
      panel.hidden = false;
      fn?.();
    };
  }

  return {
    // saved: { found, missed, total, elapsedMs } shows Continue / New game instead of Play.
    showStart({ onPlay, saved = null, onContinue, onNewGame } = {}) {
      resetEnd();
      panel.hidden = true;
      overlay.hidden = false;
      intro.hidden = !!saved;
      play.hidden = !!saved;
      savedLine.hidden = !saved;
      cont.hidden = !saved;
      fresh.hidden = !saved;
      play.onclick = closeOverlay(onPlay);
      cont.onclick = closeOverlay(onContinue);
      fresh.onclick = closeOverlay(onNewGame);
      if (saved) {
        savedLine.textContent = `Game in progress: ${formatStats(saved, saved.elapsedMs)}`;
        cont.focus();
      } else {
        play.focus();
      }
    },
    get overlayOpen() { return !overlay.hidden; },
    hide() {
      resetEnd();
      onNext = null;
      panel.hidden = true;
    },
    onSkip(fn) { skip.onclick = fn; },
    onEndGame(fn) { onEndGame = fn; },
    setPrompt(name) {
      prompt.textContent = name;
    },
    // Rebuilds the dots when max changes, then fills `left` of them.
    setTries(left, max = 3) {
      if (tries.children.length !== max) tries.replaceChildren(...Array.from({ length: max }, () => doc.createElement('i')));
      [...tries.children].forEach((dot, i) => dot.classList.toggle('on', i < left));
      tries.setAttribute('aria-label', `${left} ${left === 1 ? 'try' : 'tries'} left`);
    },
    setMessage(text = '', kind = '') {
      message.textContent = text;
      if (kind) message.dataset.kind = kind;
      else delete message.dataset.kind;
    },
    setHint(text) {
      hint.hidden = !text;
      hint.querySelector('span').textContent = text ?? '';
    },
    setStats(stats, ms) {
      counts.textContent = formatStats(stats);
      if (ms != null) time.textContent = formatTime(ms);
    },
    setTime(ms) {
      const t = formatTime(ms);
      if (time.textContent !== t) time.textContent = t;
    },
    setPaused(paused) { time.classList.toggle('paused', paused); },
    showNext(fn) {
      onNext = fn;
      skip.hidden = true;
      next.hidden = false;
      next.focus();
    },
    hideNext() {
      onNext = null;
      next.hidden = true;
      skip.hidden = false;
    },
  };
}
