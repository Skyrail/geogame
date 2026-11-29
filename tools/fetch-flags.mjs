// Downloads the flag SVGs for every country in data/countries.json into flags/.
// Source: hjnilsson/country-flags (the repo now lives at hampusborgos/country-flags), pinned to one commit.
// Usage: node tools/fetch-flags.mjs
//   (behind an HTTP proxy, Node's fetch needs NODE_USE_ENV_PROXY=1 to use it)
// Node built-ins only. flags/CREDITS.md is only written if it doesn't exist yet,
// so hand-written licence notes survive a refresh; re-check them after changing COMMIT.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { decodeMap } from '../js/map/data.js';

export const SOURCE_REPO = 'hjnilsson/country-flags';
export const COMMIT = 'c09927e63705529bbf59ca6684cd9b23225dddad';

// iso2 in data/countries.json → file name stem in the source repo, where they differ.
// None needed at this commit: the source uses XK for Kosovo, and TW, PS, EH, VA match our iso2.
// Add entries as { XX: 'yy' }, with the reason beside each.
export const FLAG_FILE_OVERRIDES = {};

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { countries } = decodeMap(JSON.parse(readFileSync(join(root, 'data/countries.json'), 'utf8')));
const outDir = join(root, 'flags');
mkdirSync(outDir, { recursive: true });

const missing = [];
let total = 0;
for (const c of countries) {
  const stem = (FLAG_FILE_OVERRIDES[c.iso2] ?? c.iso2).toLowerCase();
  const url = `https://raw.githubusercontent.com/${SOURCE_REPO}/${COMMIT}/svg/${stem}.svg`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    writeFileSync(join(outDir, `${c.iso2.toLowerCase()}.svg`), text);
    total += text.length;
  } catch (err) {
    missing.push(`${c.id} (${c.iso2}): ${err.message}`);
  }
}
console.log(`Fetched ${countries.length - missing.length} of ${countries.length} flags, ${(total / 1024).toFixed(0)} KB.`);

const creditsPath = join(outDir, 'CREDITS.md');
if (!existsSync(creditsPath)) {
  const rows = countries.map((c) => `| ${c.iso2.toLowerCase()}.svg | ${c.name} |`).join('\n');
  writeFileSync(creditsPath, `# Flag credits

Source: https://github.com/${SOURCE_REPO} at commit \`${COMMIT}\` (svg/ folder).

TODO: licence statement and per-group notes.

## Files

| File | Country |
|---|---|
${rows}
`);
  console.log('Wrote a CREDITS.md skeleton: fill in the licence notes.');
}

if (missing.length) {
  console.log('Missing:\n  ' + missing.slice(0, 20).join('\n  '));
  process.exitCode = 1;
}
