// Applies the theme and runs the toggle button. The same resolving is done before first paint by the small script in index.html.

import { normaliseTheme, resolveTheme, toggledTheme } from './theme-pref.js';

const DARK_QUERY = '(prefers-color-scheme: dark)';

// ?theme=name wins for the session (a custom block in css/theme.css). `forced` is that name, or null.
export function initTheme({ choice = 'auto', forced = null, onChange } = {}, doc = document, win = window) {
  const root = doc.documentElement;
  const button = doc.getElementById('theme-btn');
  const mq = win.matchMedia?.(DARK_QUERY);
  let current = normaliseTheme(choice);

  const shown = () => forced ?? resolveTheme(current, !!mq?.matches);
  function apply() {
    const t = shown();
    root.dataset.theme = t;
    if (button) {
      button.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      button.dataset.shown = t;
    }
  }
  mq?.addEventListener?.('change', () => { if (current === 'auto') apply(); }); // 'auto' follows the device live

  button?.addEventListener('click', () => {
    forced = null; // an explicit choice ends a ?theme= preview
    current = toggledTheme(shown());
    apply();
    onChange?.(current);
  });

  apply();
  return {
    get choice() { return current; },
    set(next) { current = normaliseTheme(next); apply(); onChange?.(current); },
    refresh(next) { current = normaliseTheme(next); apply(); }, // after an import: no save
  };
}
