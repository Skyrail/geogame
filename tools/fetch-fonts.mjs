// Downloads the latin subset of Space Grotesk and Inter (variable woff2) from the Google Fonts CSS2 API into fonts/.
// One-off, like fetch-flags.mjs: the site itself never talks to Google (the files are committed and served from the repo).
// Usage: node tools/fetch-fonts.mjs
// Node built-ins only. fonts/CREDITS.md records the URLs it used; fonts/OFL.txt is the licence (hand-written, kept).

import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const FAMILIES = [
  { file: 'space-grotesk.woff2', css: 'family=Space+Grotesk:wght@500..700', name: 'Space Grotesk' },
  { file: 'inter.woff2', css: 'family=Inter:wght@400..600', name: 'Inter' },
];
// Google serves woff2 to a modern browser's user agent.
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

// Pure: the url of the `/* latin */` face in a Google Fonts stylesheet (null when there is none).
export function latinUrl(css) {
  const block = css.split('/* ').find((b) => b.startsWith('latin */'));
  return block?.match(/url\((https:\/\/[^)]+\.woff2)\)/)?.[1] ?? null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'fonts');
  mkdirSync(out, { recursive: true });
  const used = [];
  for (const f of FAMILIES) {
    const cssUrl = `https://fonts.googleapis.com/css2?${f.css}&display=swap`;
    const css = await (await fetch(cssUrl, { headers: { 'User-Agent': UA } })).text();
    const url = latinUrl(css);
    if (!url) throw new Error(`no latin face for ${f.name}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    writeFileSync(join(out, f.file), bytes);
    used.push(`- ${f.name}: \`${f.file}\` (${bytes.length} bytes)\n  - stylesheet: ${cssUrl}\n  - file: ${url}`);
    console.log(`${f.file}: ${bytes.length} bytes`);
  }
  writeFileSync(join(out, 'CREDITS.md'), `# Fonts\n\nSpace Grotesk (Florian Karsten) and Inter (Rasmus Andersson), both under the SIL Open Font License 1.1 (see OFL.txt).\nDownloaded once by \`tools/fetch-fonts.mjs\` (latin subset, variable woff2) from the Google Fonts CSS2 API; the site serves them itself.\n\n${used.join('\n')}\n`);
}
