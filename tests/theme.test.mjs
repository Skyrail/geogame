// M20: the theme tokens (parity and contrast), the theme pref, and its place in the prefs record and exports.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normaliseTheme, resolveTheme, toggledTheme } from '../js/theme-pref.js';
import { loadThemePref, saveThemePref, loadPrefs, savePrefs, loadMapPrefs, saveMapPrefs, readExportParts, applyImport, PREFS_KEY } from '../js/store.js';
import { buildExport, parseImport } from '../js/transfer.js';

const css = readFileSync(new URL('../css/theme.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const block = (selector) => {
  const m = css.match(new RegExp(`${selector.replace(/[[\]"().]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  assert.ok(m, `${selector} block`);
  return Object.fromEntries([...m[1].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((x) => [x[1], x[2].trim()]));
};
const light = block(':root,\n[data-theme="light"]'), dark = block('[data-theme="dark"]');

function fakeStorage() {
  const m = new Map();
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
}

test('light and dark define exactly the same variables, with the brief\'s tokens', () => {
  assert.deepEqual(Object.keys(light).sort(), Object.keys(dark).sort());
  for (const t of ['panel', 'panel-2', 'line', 'text', 'muted', 'accent', 'accent-soft', 'accent-ink', 'accent-strong', 'ok', 'bad', 'bad-text', 'land-in', 'land-out', 'edge-in', 'scrim', 'shadow']) {
    assert.ok(`--${t}` in light, `--${t}`);
  }
  assert.equal(light['--accent'], '#f0a92e');
  assert.equal(dark['--accent'], '#f5b544');
  assert.equal(light['--accent-ink'], '#1a1300');
  assert.equal(light['--accent-strong'], '#a05f00');
  assert.equal(dark['--accent-strong'], '#f5b544');
});

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('text pairs pass 4.5:1 in both themes', () => {
  const pairs = [
    ['--text', '--panel'], ['--text', '--panel-2'], ['--muted', '--panel'], ['--muted', '--panel-2'],
    ['--accent-ink', '--accent'], ['--accent-ink', '--accent-hover'], ['--accent-strong', '--panel'], ['--accent-strong', '--accent-soft'],
    ['--bad-text', '--panel'], ['--ok-text', '--panel'], ['--text', '--accent-soft'],
  ];
  for (const [name, theme] of [['light', light], ['dark', dark]]) {
    for (const [fg, bg] of pairs) {
      const c = contrast(theme[fg], theme[bg]);
      assert.ok(c >= 4.5, `${name}: ${fg} on ${bg} is ${c.toFixed(2)}:1`);
    }
  }
});

test('the theme choice normalises, resolves and toggles', () => {
  for (const bad of [undefined, null, 'night', 3, {}]) assert.equal(normaliseTheme(bad), 'auto');
  assert.equal(normaliseTheme('dark'), 'dark');
  assert.equal(resolveTheme('auto', true), 'dark');
  assert.equal(resolveTheme('auto', false), 'light');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(toggledTheme('light'), 'dark');
  assert.equal(toggledTheme('dark'), 'light');
});

test('the theme is stored in the prefs record only when it is not auto, and each save keeps the rest', () => {
  const st = fakeStorage();
  assert.equal(loadThemePref(st), 'auto');
  savePrefs({ mode: 'name' }, st);
  assert.deepEqual(Object.keys(JSON.parse(st.map.get(PREFS_KEY))), ['v', 'settings']); // exactly as before M20
  assert.ok(saveThemePref('dark', st));
  assert.equal(loadThemePref(st), 'dark');
  assert.equal(loadPrefs(st).mode, 'name');
  savePrefs({ mode: 'find', maxTries: 2 }, st);
  saveMapPrefs({ projection: 'mercator', centre: null }, st);
  assert.equal(loadThemePref(st), 'dark');
  assert.equal(loadMapPrefs(st).projection, 'mercator');
  saveThemePref('auto', st);
  assert.equal('theme' in JSON.parse(st.map.get(PREFS_KEY)), false);
  st.setItem(PREFS_KEY, JSON.stringify({ v: 1, settings: {}, theme: 'neon' }));
  assert.equal(loadThemePref(st), 'auto');
});

test('the theme is exported and imported with the other prefs', () => {
  const st = fakeStorage();
  savePrefs({ mode: 'name' }, st);
  saveThemePref('dark', st);
  const file = buildExport(readExportParts(st), 'everything', new Date());
  assert.equal(file.prefs.theme, 'dark');
  const parsed = parseImport(JSON.stringify(file), { canRestore: () => true });
  assert.equal(parsed.parts.prefs.theme, 'dark');
  const other = fakeStorage();
  assert.ok(applyImport({ settings: parsed.parts.prefs.settings, theme: parsed.parts.prefs.theme }, other));
  assert.equal(loadThemePref(other), 'dark');
  assert.ok(applyImport({ settings: { mode: 'find' } }, other)); // an older file: no theme, the one here stays
  assert.equal(loadThemePref(other), 'dark');
  // auto is left out of an export, so an old reader sees exactly the old shape
  saveThemePref('auto', st);
  assert.equal('theme' in buildExport(readExportParts(st), 'everything', new Date()).prefs, false);
});
