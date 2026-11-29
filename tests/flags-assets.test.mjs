import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { decodeMap } from '../js/map/data.js';
import { checkFlags, MAX_FILE_BYTES } from '../tools/check-flags.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { countries } = decodeMap(JSON.parse(readFileSync(join(root, 'data/countries.json'), 'utf8')));

test('flags/ passes the asset check', () => {
  const r = checkFlags(root);
  assert.deepEqual(r.errors, []);
});

test('every country has a flag file named by lower-case iso2', () => {
  const files = new Set(readdirSync(join(root, 'flags')));
  for (const c of countries) assert.ok(files.has(`${c.iso2.toLowerCase()}.svg`), `${c.id} ${c.iso2}`);
});

test('there are exactly as many flag files as countries', () => {
  const svgs = readdirSync(join(root, 'flags')).filter((f) => f.endsWith('.svg'));
  assert.equal(svgs.length, countries.length);
});

test('the size cap is enforced and sensible', () => {
  assert.ok(MAX_FILE_BYTES >= 100 * 1024);
  const r = checkFlags(root);
  for (const s of r.biggest) assert.ok(s.bytes <= MAX_FILE_BYTES, s.file);
});

test('CREDITS.md names the source commit and the unusual flags', () => {
  const credits = readFileSync(join(root, 'flags/CREDITS.md'), 'utf8');
  assert.match(credits, /[0-9a-f]{40}/);
  for (const f of ['tw', 'ps', 'xk', 'eh', 'va']) assert.ok(credits.includes(`${f}.svg`), f);
});
