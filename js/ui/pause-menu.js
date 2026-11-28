// Pause button (with the map controls) and pause menu. Plain DOM, no game or map logic.

const CONFIRM_MS = 3000;

export function initPauseMenu({ onPause, onResume, onSave, onSaveExit, onExit, onEnd } = {}, doc = document) {
  const $ = (id) => doc.getElementById(id);
  const button = $('pause-btn'), overlay = $('pause-overlay'), status = $('pause-status');
  const resume = $('pause-resume'), exit = $('pause-exit'), end = $('pause-end');
  const confirms = new Map(); // button → { label, timer }

  // Two-step confirm for the buttons that lose progress: the first click asks, a second within 3 s acts.
  function confirmable(btn, ask, act) {
    const label = btn.textContent;
    const reset = () => { clearTimeout(confirms.get(btn)); confirms.delete(btn); btn.textContent = label; btn.classList.remove('confirm'); };
    btn.addEventListener('click', () => {
      if (!confirms.has(btn)) {
        btn.textContent = ask;
        btn.classList.add('confirm');
        confirms.set(btn, setTimeout(reset, CONFIRM_MS));
        return;
      }
      reset();
      act();
    });
    return reset;
  }

  const resets = [
    confirmable(exit, 'Sure? Exit without saving', () => onExit?.()),
    confirmable(end, 'Sure? End game', () => onEnd?.()),
  ];

  const menu = {
    get isOpen() { return !overlay.hidden; },
    open(statusText = '') {
      status.textContent = statusText;
      overlay.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      resume.focus();
    },
    close() {
      if (overlay.hidden) return;
      for (const r of resets) r();
      overlay.hidden = true;
      button.setAttribute('aria-expanded', 'false');
    },
    // Shown only while a game is live (and no other overlay is up).
    setAvailable(on) { button.hidden = !on; },
  };

  button.addEventListener('click', () => (menu.isOpen ? onResume?.() : onPause?.()));
  resume.addEventListener('click', () => onResume?.());
  $('pause-save').addEventListener('click', () => onSave?.());
  $('pause-save-exit').addEventListener('click', () => onSaveExit?.());
  overlay.addEventListener('click', (e) => { if (e.target === overlay) onResume?.(); }); // click the scrim to resume
  return menu;
}
