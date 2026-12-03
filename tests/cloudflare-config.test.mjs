import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (p) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), 'utf8');

test('terrain-sources.json lists the eight NASA pictures, each with a size and SHA-256', () => {
  const s = JSON.parse(read('tools/terrain-sources.json'));
  assert.equal(s.files.length, 8);
  assert.deepEqual(s.files.map((f) => f.file.match(/\.([A-D][12])\.jpg$/)?.[1]).sort(), ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'D1', 'D2']);
  for (const f of s.files) {
    assert.match(f.sha256, /^[0-9a-f]{64}$/);
    assert.ok(Number.isInteger(f.bytes) && f.bytes > 1e6);
    assert.ok(f.url.startsWith('https://') && f.url.endsWith(f.file));
  }
  assert.match(s.r2Prefix, /^sources\/bmng\/august\/$/);
});

test('wrangler.jsonc serves dist/ as static assets only, with no script', () => {
  const w = read('wrangler.jsonc').replace(/^\s*\/\/.*$/gm, '');
  const c = JSON.parse(w);
  assert.equal(c.name, 'geogame');
  assert.equal(c.assets.directory, './dist');
  assert.equal(c.main, undefined);
});

test('the workflows use the same bucket and a pinned Wrangler, and deploy only from main', () => {
  for (const f of ['terrain-sources', 'terrain-build', 'deploy']) {
    const y = read(`.github/workflows/${f}.yml`);
    assert.match(y, /BUCKET: 30kft-prod-geo-game-assets/);
    assert.match(y, /WRANGLER: wrangler@4\.\d+\.\d+/);
    assert.doesNotMatch(y, /CLOUDFLARE_API_TOKEN: [^$\s]/); // only ever from secrets
  }
  assert.match(read('.github/workflows/deploy.yml'), /if: github\.ref == 'refs\/heads\/main'/);
});

test('every Cloudflare job names the environment that holds the secrets', () => {
  for (const f of ['terrain-sources', 'terrain-build', 'deploy']) assert.match(read(`.github/workflows/${f}.yml`), /^    environment: geogame-cloudflare$/m);
});

test('the deploy checks the terrain before and after deploying, and redeploys once if the live site lacks it', () => {
  const y = read('.github/workflows/deploy.yml');
  assert.match(y, /Check dist\/ has the terrain/);
  assert.match(y, /Check the live site has the terrain, redeploy once if not/);
  assert.equal((y.match(/wrangler"? deploy|\$WRANGLER" deploy/g) ?? []).length, 2); // the deploy and the one retry
});
