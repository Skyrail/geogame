// M20: the two fonts are vendored: committed, small, and the only things css/fonts.css points at.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { latinUrl } from '../tools/fetch-fonts.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const fonts = join(root, 'fonts');

test('the font files, the licence and the credits are committed', () => {
  for (const f of ['space-grotesk.woff2', 'inter.woff2', 'OFL.txt', 'CREDITS.md']) assert.ok(existsSync(join(fonts, f)), f);
  for (const f of ['space-grotesk.woff2', 'inter.woff2']) assert.equal(readFileSync(join(fonts, f)).subarray(0, 4).toString(), 'wOF2', `${f} is woff2`);
});

test('fonts/ stays under the 150 KB budget', () => {
  const total = readdirSync(fonts).reduce((n, f) => n + statSync(join(fonts, f)).size, 0);
  assert.ok(total <= 150 * 1024, `fonts/ is ${total} bytes`);
});

test('every @font-face src points at a committed file, and nothing is remote', () => {
  const css = readFileSync(join(root, 'css/fonts.css'), 'utf8');
  const urls = [...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]);
  assert.equal(urls.length, 2);
  for (const u of urls) {
    assert.ok(!/^(?:https?:)?\/\//.test(u), u);
    assert.ok(existsSync(resolve(root, 'css', u)), u);
  }
  assert.match(css, /font-display:\s*swap/);
  assert.match(css, /'Space Grotesk'/);
  assert.match(css, /'Inter'/);
});

test('index.html preloads both fonts from the site', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  for (const f of ['space-grotesk', 'inter']) assert.match(html, new RegExp(`<link rel="preload" href="fonts/${f}\\.woff2" as="font" type="font/woff2" crossorigin>`));
});

test('latinUrl picks the latin face from a Google Fonts stylesheet', () => {
  const css = '/* cyrillic */\n@font-face { src: url(https://fonts.gstatic.com/a.woff2) format(\'woff2\'); }\n/* latin */\n@font-face { src: url(https://fonts.gstatic.com/b.woff2) format(\'woff2\'); }\n/* latin-ext */\n@font-face { src: url(https://fonts.gstatic.com/c.woff2) }';
  assert.equal(latinUrl(css), 'https://fonts.gstatic.com/b.woff2');
  assert.equal(latinUrl('/* greek */ @font-face {}'), null);
});
