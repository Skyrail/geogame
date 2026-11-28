// M16: the site must work under a sub-path (GitHub Pages serves it at /geogame/), so no URL in the
// runtime files may be root-absolute ("/x") or protocol-relative ("//host/x").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

function filesUnder(dir, ext) {
  return readdirSync(join(root, dir), { recursive: true })
    .filter((f) => f.endsWith(ext))
    .map((f) => join(root, dir, f));
}

// Each pattern captures the URL. They cover HTML attributes, CSS url(), and the JS ways of naming a file.
const PATTERNS = {
  html: [/\b(?:src|href)\s*=\s*["']([^"']*)["']/g],
  css: [/url\(\s*["']?([^"')]*)["']?\s*\)/g, /@import\s+["']([^"']*)["']/g],
  js: [
    /\bimport\s*\(\s*["'`]([^"'`]*)["'`]/g,          // import('./x.js')
    /\b(?:import|export)\b[^;'"`]*?\bfrom\s*["']([^"']*)["']/g, // import { a } from './x.js'
    /\bimport\s*["']([^"']*)["']/g,                   // import './x.js'
    /\bfetch\s*\(\s*["'`]([^"'`]*)["'`]/g,            // fetch('x')
    /\bloadJson\s*\(\s*["'`]([^"'`]*)["'`]/g,         // loadJson('x')
    /\bnew\s+URL\s*\(\s*["'`]([^"'`]*)["'`]/g,        // new URL('x', …)
    /\.(?:src|href)\s*=\s*["'`]([^"'`]*)["'`]/g,      // img.src = 'x'
  ],
};

function rootAbsoluteUrls(text, kind) {
  const found = [];
  for (const re of PATTERNS[kind]) {
    for (const m of text.matchAll(re)) if (m[1].startsWith('/')) found.push(m[1]);
  }
  return found;
}

test('the checker spots root-absolute and protocol-relative URLs, and passes relative ones', () => {
  assert.deepEqual(rootAbsoluteUrls('<link href="/css/a.css"><script src="js/main.js">', 'html'), ['/css/a.css']);
  assert.deepEqual(rootAbsoluteUrls('a { background: url(/img/x.png) } b { background: url("i.png") }', 'css'), ['/img/x.png']);
  assert.deepEqual(rootAbsoluteUrls("import { a } from '/js/a.js';\nimport b from './b.js';", 'js'), ['/js/a.js']);
  assert.deepEqual(rootAbsoluteUrls("await import('/debug.js'); fetch(`/data/x.json`); fetch('data/x.json')", 'js'), ['/debug.js', '/data/x.json']);
  assert.deepEqual(rootAbsoluteUrls("new URL('//cdn.example/x', import.meta.url); img.src = '/flags/ml.svg'", 'js'), ['//cdn.example/x', '/flags/ml.svg']);
});

test('no root-absolute URLs in index.html, css/ or js/', () => {
  const bad = [];
  const check = (file, kind) => {
    for (const url of rootAbsoluteUrls(readFileSync(file, 'utf8'), kind)) bad.push(`${relative(root, file)}: ${url}`);
  };
  check(join(root, 'index.html'), 'html');
  for (const f of filesUnder('css', '.css')) check(f, 'css');
  const js = filesUnder('js', '.js');
  assert.ok(js.length > 20, 'found the js files');
  for (const f of js) check(f, 'js');
  assert.deepEqual(bad, []);
});
