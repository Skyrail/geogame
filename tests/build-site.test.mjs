import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { build, rewriteIndex, gitVersion, REPO_ROOT, RUNTIME_DIRS, addTerrainMeta, headersFile, resolveTerrain, pinnedTerrainVersion, IMMUTABLE } from '../tools/build-site.mjs';

const tmp = mkdtempSync(join(tmpdir(), 'geogame-build-'));
const out = join(tmp, 'dist');
test.after(() => rmSync(tmp, { recursive: true, force: true }));

const filesIn = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile()).map((d) => relative(dir, join(d.parentPath, d.name)).split(sep).join('/')).sort();
const runtimeFiles = () => RUNTIME_DIRS.flatMap((d) => filesIn(join(REPO_ROOT, d)).filter((f) => !f.split('/').some((p) => p.startsWith('.'))).map((f) => `${d}/${f}`)).sort();

// A tiny stand-in for a terrain bundle: two sets, a tile and a meta.json, and a dotfile that must not ship.
const fakeTerrain = join(tmp, 'bundle');
mkdirSync(join(fakeTerrain, 'winkel-tripel/0/0'), { recursive: true });
mkdirSync(join(fakeTerrain, 'mercator/0/0'), { recursive: true });
writeFileSync(join(fakeTerrain, 'winkel-tripel/0/0/0.webp'), 'tile');
writeFileSync(join(fakeTerrain, 'winkel-tripel/meta.json'), '{}');
writeFileSync(join(fakeTerrain, 'mercator/0/0/0.webp'), 'tile');
writeFileSync(join(fakeTerrain, '.DS_Store'), 'x');

test('build: index.html, version.txt and _headers on top, the code under <version>/', () => {
  const r = build({ out, version: 'test', terrain: null });
  assert.equal(r.version, 'test');
  assert.equal(r.terrainVersion, null);
  assert.deepEqual(readdirSync(out).sort(), ['_headers', 'index.html', 'test', 'version.txt']);
  assert.deepEqual(readdirSync(join(out, 'test')).sort(), ['css', 'data', 'flags', 'fonts', 'js']);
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

test('build: without tiles there is no terrain folder and no meta tag', () => {
  assert.ok(!readFileSync(join(out, 'index.html'), 'utf8').includes('geogame-terrain'));
  assert.equal(readFileSync(join(out, '_headers'), 'utf8').match(/Cache-Control/g).length, 1);
});

test('build: the tiles go to terrain/<terrain-version>/, outside the code folder, named in a meta tag', () => {
  const r = build({ out, version: 'v1', terrain: { dir: fakeTerrain, version: 'abc1234' } });
  assert.equal(r.terrainVersion, 'abc1234');
  assert.deepEqual(readdirSync(out).sort(), ['_headers', 'index.html', 'terrain', 'v1', 'version.txt']);
  assert.deepEqual(filesIn(join(out, 'terrain')), ['abc1234/mercator/0/0/0.webp', 'abc1234/winkel-tripel/0/0/0.webp', 'abc1234/winkel-tripel/meta.json']);
  assert.ok(!existsSync(join(out, 'v1', 'terrain')));
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  assert.ok(html.includes('<meta name="geogame-terrain" content="terrain/abc1234/">\n</head>'));
});

test('build: _headers caches the code and tile folders for a year, and nothing else', () => {
  const h = readFileSync(join(out, '_headers'), 'utf8');
  assert.equal(h, headersFile('v1', 'abc1234'));
  assert.ok(h.includes(`/v1/*\n  Cache-Control: ${IMMUTABLE}\n`));
  assert.ok(h.includes(`/terrain/abc1234/*\n  Cache-Control: ${IMMUTABLE}\n`));
  assert.ok(!/^\/(index\.html|version\.txt|\*)/m.test(h)); // the page itself always revalidates
  assert.equal(IMMUTABLE, 'public, max-age=31536000, immutable');
});

test('resolveTerrain: an explicit folder (the deploy), the local terrain/, or none', () => {
  const root = join(tmp, 'repo');
  mkdirSync(root, { recursive: true });
  assert.equal(resolveTerrain({ root }), null);
  assert.equal(pinnedTerrainVersion(root), null);
  assert.throws(() => resolveTerrain({ root, dir: fakeTerrain }), /terrain\.version/);
  assert.throws(() => resolveTerrain({ root, dir: join(tmp, 'missing'), version: 'abc' }), /No terrain folder/);
  writeFileSync(join(root, 'terrain.version'), 'def5678-z5\n');
  assert.equal(pinnedTerrainVersion(root), 'def5678-z5');
  assert.deepEqual(resolveTerrain({ root, dir: fakeTerrain }), { dir: fakeTerrain, version: 'def5678-z5' });
  assert.deepEqual(resolveTerrain({ root, dir: fakeTerrain, version: 'x1' }), { dir: fakeTerrain, version: 'x1' });
  assert.throws(() => resolveTerrain({ root, dir: fakeTerrain, version: '../x' }), /Bad terrain version/);
  mkdirSync(join(root, 'terrain'));
  assert.deepEqual(resolveTerrain({ root }), { dir: join(root, 'terrain'), version: 'local' }); // a local build of the tiles
});

test('addTerrainMeta needs exactly one </head>', () => {
  assert.equal(addTerrainMeta('<head></head>', 'v'), '<head>  <meta name="geogame-terrain" content="terrain/v/">\n</head>');
  assert.throws(() => addTerrainMeta('<head>', 'v'), /0 times/);
});

test('build: a rerun leaves no stale files', () => {
  writeFileSync(join(out, 'stale.txt'), 'old');
  build({ out, version: 'test2', terrain: null });
  assert.deepEqual(readdirSync(out).sort(), ['_headers', 'index.html', 'test2', 'version.txt']);
  assert.ok(!existsSync(join(out, 'stale.txt')));
});

test('build: rejects unsafe versions and the repo root as the output', () => {
  assert.throws(() => build({ out, version: '../x', terrain: null }), /Bad version/);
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
