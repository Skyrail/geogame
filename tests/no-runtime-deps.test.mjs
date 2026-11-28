// The site (index.html, css/, js/) must stay vanilla: no node_modules, no bare-specifier imports, no external URLs in imports, src or href.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

async function walk(dir, ext) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p, ext)));
    else if (e.name.endsWith(ext)) out.push(p);
  }
  return out;
}

const files = [join(ROOT, 'index.html'), ...(await walk(join(ROOT, 'js'), '.js')), ...(await walk(join(ROOT, 'css'), '.css'))];

// Specifiers of static imports (`import x from 'a'`, `import 'a'`, `export … from 'a'`) and dynamic `import('a')`.
const SPECIFIER = /(?:\bimport\s*(?:[^'"()]*?\bfrom\s*)?|\bexport\s[^'";]*?\bfrom\s*|\bimport\s*\(\s*)(['"])([^'"]+)\1/g;
const isRelative = (s) => s.startsWith('./') || s.startsWith('../') || s.startsWith('/');

test('there are site files to check', () => {
  assert.ok(files.length > 10);
});

test('nothing in the site mentions node_modules', async () => {
  for (const f of files) assert.ok(!(await readFile(f, 'utf8')).includes('node_modules'), `${relative(ROOT, f)} mentions node_modules`);
});

test('every import in js/ is a relative or root path (no bare specifiers, no URLs)', async () => {
  for (const f of files.filter((x) => x.endsWith('.js'))) {
    const src = await readFile(f, 'utf8');
    for (const m of src.matchAll(SPECIFIER)) assert.ok(isRelative(m[2]), `${relative(ROOT, f)} imports "${m[2]}"`);
  }
});

test('no http(s) URL in an import, src, href or CSS url()', async () => {
  const attr = /\b(?:src|href)\s*=\s*["']\s*https?:\/\//i;
  const cssUrl = /url\(\s*["']?\s*https?:\/\//i;
  const imp = /\bimport\b[^;\n]*["']https?:\/\//;
  for (const f of files) {
    const src = await readFile(f, 'utf8');
    assert.ok(!attr.test(src) && !cssUrl.test(src) && !imp.test(src), `${relative(ROOT, f)} references an external URL`);
  }
});
