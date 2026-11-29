import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { build, rewriteIndex, gitVersion, REPO_ROOT, RUNTIME_DIRS } from '../tools/build-site.mjs';

const tmp = mkdtempSync(join(tmpdir(), 'geogame-build-'));
const out = join(tmp, 'dist');
test.after(() => rmSync(tmp, { recursive: true, force: true }));

const filesIn = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile()).map((d) => relative(dir, join(d.parentPath, d.name)).split(sep).join('/')).sort();
const runtimeFiles = () => RUNTIME_DIRS.flatMap((d) => filesIn(join(REPO_ROOT, d)).filter((f) => !f.split('/').some((p) => p.startsWith('.'))).map((f) => `${d}/${f}`)).sort();

test('build: index.html and version.txt on top, everything else under <version>/', () => {
  const r = build({ out, version: 'test' });
  assert.equal(r.version, 'test');
  assert.deepEqual(readdirSync(out).sort(), ['index.html', 'test', 'version.txt']);
  assert.deepEqual(readdirSync(join(out, 'test')).sort(), ['css', 'data', 'flags', 'fonts', 'js', ...RUNTIME_DIRS.filter((d) => d === 'terrain')].sort()); // (terrain/ only once it has been built)
  assert.equal(readFileSync(join(out, 'version.txt'), 'utf8'), 'test\n');
  assert.equal(r.files, filesIn(out).length);
});

test('build: the tags point into the versioned folder', () => {
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  assert.ok(html.includes('<link rel="stylesheet" href="test/css/theme.css">'));
  assert.ok(html.includes('<link rel="stylesheet" href="test/css/fonts.css">'));
  assert.ok(html.includes('href="test/fonts/inter.woff2"') && html.includes('href="test/fonts/space-grotesk.woff2"'));
  assert.ok(html.includes('<link rel="stylesheet" href="test/css/main.css">'));
  assert.ok(html.includes('<link rel="stylesheet" href="test/css/ui.css">'));
  assert.ok(html.includes('<script type="module" src="test/js/main.js"></script>'));
  assert.ok(!/(?:href|src)="(?:css|js|fonts)\//.test(html));
});

test('build: every runtime file is copied byte for byte, and nothing else', () => {
  const expected = runtimeFiles();
  assert.ok(expected.includes('flags/CREDITS.md') && expected.includes('data/countries.json') && expected.includes('js/debug.js'));
  assert.deepEqual(filesIn(join(out, 'test')), expected);
  for (const f of ['js/main.js', 'data/capitals.json', 'flags/ml.svg']) {
    assert.ok(readFileSync(join(out, 'test', f)).equals(readFileSync(join(REPO_ROOT, f))), f);
  }
  const all = filesIn(out);
  for (const bad of ['tools/', 'tests/', 'e2e/', 'docs/', 'node_modules/', 'package', 'README.md', 'playwright', '.DS_Store', '.git']) {
    assert.ok(!all.some((f) => f.includes(bad)), `no ${bad} in dist`);
  }
});

test('build: a rerun leaves no stale files', () => {
  writeFileSync(join(out, 'stale.txt'), 'old');
  build({ out, version: 'test2' });
  assert.deepEqual(readdirSync(out).sort(), ['index.html', 'test2', 'version.txt']);
  assert.ok(!existsSync(join(out, 'stale.txt')));
});

test('build: rejects unsafe versions and the repo root as the output', () => {
  assert.throws(() => build({ out, version: '../x' }), /Bad version/);
  assert.throws(() => build({ out, version: '' }), /Bad version/);
  assert.throws(() => build({ out: REPO_ROOT, version: 'test' }), /repo root/);
});

test('rewriteIndex fails unless each tag is there exactly once', () => {
  const ok = '<link href="fonts/space-grotesk.woff2"><link href="fonts/inter.woff2"><link rel="stylesheet" href="css/fonts.css"><link rel="stylesheet" href="css/theme.css"><link rel="stylesheet" href="css/main.css"><link rel="stylesheet" href="css/ui.css"><script type="module" src="js/main.js"></script>';
  assert.ok(rewriteIndex(ok, 'v1').includes('src="v1/js/main.js"'));
  assert.throws(() => rewriteIndex(ok.replace('css/main.css', 'css/other.css'), 'v1'), /css\/main\.css.*0 times/);
  assert.throws(() => rewriteIndex(ok + '<script type="module" src="js/main.js"></script>', 'v1'), /js\/main\.js.*2 times/);
});

test('gitVersion is the short hash, with -dirty for uncommitted changes', () => {
  assert.match(gitVersion(), /^[0-9a-f]{7,}(-dirty)?$/);
});
