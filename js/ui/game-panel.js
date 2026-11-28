// Game panel and start overlay. Plain DOM setters, no game or map logic.

export function formatKm(km) {
  if (km == null) return 'Not that one';
  if (km < 1) return 'under 1 km out';
  return `${Math.round(km).toLocaleString('en-GB')} km out`;
}

export function formatStats({ found, missed, total }) {
  return `${found} / ${total} found · ${missed} missed`;
}

export function initGamePanel(doc = document) {
  const $ = (id) => doc.getElementById(id);
  const panel = $('game-panel'), overlay = $('start-overlay');
  const prompt = $('gp-prompt'), tries = $('gp-tries'), hint = $('gp-hint'), message = $('gp-message');
  const status = $('gp-status'), skip = $('gp-skip'), next = $('gp-next'), again = $('gp-again');
  const label = panel.querySelector('.gp-label');
  let onNext = null;

  // Enter triggers Next from anywhere (a focused Next button already does it natively).
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && onNext && !next.hidden && doc.activeElement !== next) {
      e.preventDefault();
      next.click();
    }
  });
  next.addEventListener('click', () => onNext?.());

  return {
    showStart(onPlay) {
      panel.hidden = true;
      overlay.hidden = false;
      const play = $('start-play');
      play.onclick = () => {
        overlay.hidden = true;
        panel.hidden = false;
        onPlay();
      };
      play.focus();
    },
    onSkip(fn) { skip.onclick = fn; },
    setPrompt(name) {
      label.hidden = false;
      tries.hidden = false;
      again.hidden = true;
      skip.hidden = false;
      prompt.textContent = name;
    },
    setTries(n) {
      [...tries.children].forEach((dot, i) => dot.classList.toggle('on', i < n));
      tries.setAttribute('aria-label', `${n} ${n === 1 ? 'try' : 'tries'} left`);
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
    setStats(stats) { status.textContent = formatStats(stats); },
    showNext(fn) {
      onNext = fn;
      skip.hidden = true;
      next.hidden = false;
      next.focus();
    },
    hideNext() {
      onNext = null;
      next.hidden = true;
      skip.hidden = !again.hidden;
    },
    showComplete(stats, onPlayAgain) {
      onNext = null;
      next.hidden = true;
      skip.hidden = true;
      label.hidden = true;
      tries.hidden = true;
      hint.hidden = true;
      prompt.textContent = 'All done!';
      message.textContent = `${stats.found} found · ${stats.missed} missed`;
      delete message.dataset.kind;
      status.textContent = formatStats(stats);
      again.hidden = false;
      again.onclick = () => { again.hidden = true; onPlayAgain(); };
      again.focus();
    },
  };
}
