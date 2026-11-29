// Validates flags/ against data/countries.json.
// Usage: node tools/check-flags.mjs   (exit code 1 if anything is wrong)
// Also imported by tests/flags-assets.test.mjs. Node built-ins only.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { decodeMap } from '../js/map/data.js';

export const MAX_FILE_BYTES = 300 * 1024; // a few detailed emblems (El Salvador, Bolivia) are ~240 KB
export const TOTAL_NOTE_BYTES = 4 * 1024 * 1024; // note it in the milestone notes if flags/ grows past this

const defaultRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

export function checkFlags(root = defaultRoot) {
  const errors = [];
  const { countries } = decodeMap(JSON.parse(readFileSync(join(root, 'data/countries.json'), 'utf8')));
  const dir = join(root, 'flags');
  const files = readdirSync(dir).filter((f) => f.endsWith('.svg'));
  const credits = readFileSync(join(dir, 'CREDITS.md'), 'utf8');
  const expected = new Set(countries.map((c) => `${c.iso2.toLowerCase()}.svg`));

  const sizes = [];
  for (const file of files) {
    if (!expected.has(file)) errors.push(`${file}: no country has this iso2`);
    const text = readFileSync(join(dir, file), 'utf8');
    const bytes = statSync(join(dir, file)).size;
    sizes.push({ file, bytes });
    if (bytes > MAX_FILE_BYTES) errors.push(`${file}: ${bytes} bytes is over the ${MAX_FILE_BYTES} byte cap`);
    const root_ = text.match(/<svg\b[^>]*>/);
    if (!root_) errors.push(`${file}: no root <svg> element`);
    else if (!/\bviewBox\s*=/.test(root_[0]) && !(/\bwidth\s*=/.test(root_[0]) && /\bheight\s*=/.test(root_[0]))) {
      errors.push(`${file}: <svg> has neither a viewBox nor width and height`);
    }
    if (/<script\b/i.test(text)) errors.push(`${file}: contains <script>`);
    for (const m of text.matchAll(/\bhref\s*=\s*["']([^"']*)["']/g)) {
      if (!m[1].startsWith('#')) errors.push(`${file}: external href "${m[1].slice(0, 40)}"`);
    }
    if (!credits.includes(file)) errors.push(`${file}: not listed in CREDITS.md`);
  }
  for (const c of countries) {
    const file = `${c.iso2.toLowerCase()}.svg`;
    if (!files.includes(file)) errors.push(`${c.id}: missing flags/${file}`);
  }
  sizes.sort((a, b) => b.bytes - a.bytes);
  const total = sizes.reduce((n, s) => n + s.bytes, 0);
  return { errors, files: files.length, total, biggest: sizes.slice(0, 5) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = checkFlags();
  console.log(`${r.files} flag files, ${(r.total / 1024).toFixed(0)} KB total${r.total > TOTAL_NOTE_BYTES ? ' (over 4 MB: note it)' : ''}.`);
  console.log('Biggest: ' + r.biggest.map((s) => `${s.file} ${(s.bytes / 1024).toFixed(0)} KB`).join(', '));
  if (r.errors.length) {
    console.log('Problems:\n  ' + r.errors.join('\n  '));
    process.exitCode = 1;
  } else console.log('OK');
}
