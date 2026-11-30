import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, resolve, sep } from 'node:path';
import { normalizeBase, resolveRequest, parseArgs } from '../tools/serve.mjs';

const root = resolve(sep, 'srv', 'site');

test('normalizeBase gives a leading and trailing slash', () => {
  assert.equal(normalizeBase(), '/');
  assert.equal(normalizeBase('/'), '/');
  assert.equal(normalizeBase('geogame'), '/geogame/');
  assert.equal(normalizeBase('/geogame'), '/geogame/');
  assert.equal(normalizeBase('/geogame/'), '/geogame/');
});

test('with the default base, paths map straight onto the root', () => {
  assert.deepEqual(resolveRequest('/', { root }), { status: 200, file: root });
  assert.deepEqual(resolveRequest('/js/main.js', { root }), { status: 200, file: join(root, 'js', 'main.js') });
});

test('a base is stripped before mapping onto the root', () => {
  const opts = { root, base: '/geogame/' };
  assert.deepEqual(resolveRequest('/geogame/', opts), { status: 200, file: root });
  assert.deepEqual(resolveRequest('/geogame/abc/css/main.css', opts), { status: 200, file: join(root, 'abc', 'css', 'main.css') });
});

test('the bare base without its slash redirects to it', () => {
  assert.deepEqual(resolveRequest('/geogame', { root, base: '/geogame/' }), { status: 301, location: '/geogame/' });
});

test('requests outside the base get 404', () => {
  const opts = { root, base: '/geogame/' };
  assert.equal(resolveRequest('/', opts).status, 404);
  assert.equal(resolveRequest('/js/main.js', opts).status, 404);
  assert.equal(resolveRequest('/geogamex/js/main.js', opts).status, 404);
});

test('no escaping the root, plain or encoded', () => {
  for (const base of ['/', '/geogame/']) {
    for (const p of ['../etc/passwd', '..%2Fetc%2Fpasswd', '%2e%2e/etc/passwd', '%2E%2E%2F%2E%2E%2Fetc', 'js/../../x']) {
      const r = resolveRequest(base + p, { root, base });
      assert.ok(r.status === 403 || r.status === 404, `${base}${p} → ${r.status}`);
      assert.equal(r.file, undefined);
    }
  }
});

test('hidden files, raw sources, bad escapes and NUL bytes get 404', () => {
  assert.equal(resolveRequest('/.git/config', { root }).status, 404);
  assert.equal(resolveRequest('/.env', { root }).status, 404);
  assert.equal(resolveRequest('/tools/source/x.json', { root }).status, 404);
  assert.equal(resolveRequest('/%E0%A4%A', { root }).status, 404);
  assert.equal(resolveRequest('/a%00.js', { root }).status, 404);
});

test('parseArgs keeps the plain [port] usage and reads --root and --base', () => {
  assert.equal(parseArgs(['8080']).port, 8080);
  assert.equal(parseArgs([]).base, '/');
  const o = parseArgs(['8081', '--root', 'dist', '--base', 'geogame']);
  assert.equal(o.port, 8081);
  assert.equal(o.root, resolve('dist'));
  assert.equal(o.base, '/geogame/');
  assert.throws(() => parseArgs(['--nope']));
});

// --- terrain tiles are cached by the browser; everything else is revalidated
import { cacheControlFor, TILE_CACHE, startServer } from '../tools/serve.mjs';
import http from 'node:http';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as pathJoin } from 'node:path';

test('cacheControlFor: terrain tiles are cached for a year, everything else (meta.json, code, data) is revalidated', () => {
  for (const p of ['/terrain/winkel-tripel/3/2/1.webp', '/terrain/mercator-pacific/6/12/30.webp', '/geogame/abc1234/terrain/winkel-tripel/0/0/0.webp']) assert.equal(cacheControlFor(p), TILE_CACHE, p);
  assert.match(TILE_CACHE, /max-age=31536000/);
  assert.match(TILE_CACHE, /immutable/);
  for (const p of ['/terrain/winkel-tripel/meta.json', '/js/main.js', '/data/countries.json', '/flags/fr.svg', '/index.html', '/terrain/winkel-tripel/3/2.webp', '/other/3/2/1.webp', '/']) assert.equal(cacheControlFor(p), 'no-cache', p);
});

test('the server sends the tile header on a tile and no-cache on the page', async () => {
  const root = mkdtempSync(pathJoin(tmpdir(), 'geogame-serve-'));
  mkdirSync(pathJoin(root, 'terrain/winkel-tripel/1/0'), { recursive: true });
  writeFileSync(pathJoin(root, 'terrain/winkel-tripel/1/0/0.webp'), 'x');
  writeFileSync(pathJoin(root, 'index.html'), '<p>hi</p>');
  const server = startServer({ port: 0, root, base: '/' });
  await new Promise((r) => server.on('listening', r));
  const get = (path) => new Promise((resolve) => http.get({ port: server.address().port, path }, (res) => { res.resume(); resolve(res.headers); }));
  try {
    assert.equal((await get('/terrain/winkel-tripel/1/0/0.webp'))['cache-control'], TILE_CACHE);
    assert.equal((await get('/index.html'))['cache-control'], 'no-cache');
    assert.equal((await get('/terrain/winkel-tripel/1/0/9.webp'))['cache-control'], 'no-cache'); // a missing tile is a 404, never cached for a year
  } finally {
    server.close();
    rmSync(root, { recursive: true, force: true });
  }
});
