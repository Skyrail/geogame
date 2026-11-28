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
  assert.equal(resolveRequest('/.nojekyll', { root }).status, 404);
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
