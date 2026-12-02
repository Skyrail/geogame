// Builds the host-ready static site (Node built-ins only). Usage:
//   node tools/build-site.mjs [--out <dir>] [--version <v>]
// Layout of the output (default dist/):
//   index.html       the page, its three tags pointed at <version>/
//   version.txt      the version, shown in the ?debug panel
//   <version>/       css/, js/, data/, flags/, fonts/: every other file, in a folder named per release, so a new
//                    release busts every cached file at once (data and flags resolve against the module).
//   terrain/<tv>/    the terrain tiles (when there are any), outside the code folder and named per terrain build, so a code release
//                    keeps every tile URL. index.html names the folder in <meta name="geogame-terrain"> (js/map/terrain.js reads it).
//   _headers         Cloudflare's cache rules: the code and tile folders are cached for a year (their names change when they do);
//                    index.html and version.txt keep the host's default (revalidate every load).
// The version is the short commit hash, plus -dirty when the working tree has uncommitted changes.
// The tiles: --terrain <dir> (an unpacked bundle, as the deploy does; its version from --terrain-version or terrain.version), else the
// local terrain/ from tools/build-terrain.mjs as terrain/local/, else none (the map works without them).
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// The allowlist: only these are copied, so new dev files never leak into a build.
export const RUNTIME_DIRS = ['css', 'js', 'data', 'flags', 'fonts'];

// The tags in index.html that point into the versioned folder.
const TAGS = [
  ['href="fonts/space-grotesk.woff2"', (v) => `href="${v}/fonts/space-grotesk.woff2"`],
  ['href="fonts/inter.woff2"', (v) => `href="${v}/fonts/inter.woff2"`],
  ['href="css/fonts.css"', (v) => `href="${v}/css/fonts.css"`],
  ['href="css/theme.css"', (v) => `href="${v}/css/theme.css"`],
  ['href="css/main.css"', (v) => `href="${v}/css/main.css"`],
  ['href="css/ui.css"', (v) => `href="${v}/css/ui.css"`],
  ['src="js/main.js"', (v) => `src="${v}/js/main.js"`],
];

const VERSION_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

export function gitVersion(root = REPO_ROOT) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  let hash;
  try { hash = git('rev-parse', '--short', 'HEAD'); } catch {
    throw new Error('Could not read the git commit. Pass --version <v> to build outside a git checkout.');
  }
  return git('status', '--porcelain') ? `${hash}-dirty` : hash;
}

// Pure: points the three tags at the versioned folder. Throws unless each is found exactly once.
export function rewriteIndex(html, version) {
  for (const [tag, to] of TAGS) {
    const count = html.split(tag).length - 1;
    if (count !== 1) throw new Error(`index.html: expected ${tag} once, found it ${count} times`);
    html = html.replace(tag, to(version));
  }
  return html;
}

// Pure: names the terrain folder in index.html, just before </head>.
export const TERRAIN_META = 'geogame-terrain';
export function addTerrainMeta(html, terrainVersion) {
  const count = html.split('</head>').length - 1;
  if (count !== 1) throw new Error(`index.html: expected </head> once, found it ${count} times`);
  return html.replace('</head>', `  <meta name="${TERRAIN_META}" content="terrain/${terrainVersion}/">\n</head>`);
}

// Pure: the _headers file (Cloudflare Workers static assets; Netlify reads the same format).
export const IMMUTABLE = 'public, max-age=31536000, immutable';
export function headersFile(version, terrainVersion = null) {
  const rule = (path) => `/${path}/*\n  Cache-Control: ${IMMUTABLE}\n`;
  return `# Written by tools/build-site.mjs. index.html and version.txt keep the host's default (revalidate on every load).\n${rule(version)}${terrainVersion ? rule(`terrain/${terrainVersion}`) : ''}`;
}

// The pinned terrain bundle (terrain.version at the repo root), or null.
export function pinnedTerrainVersion(root = REPO_ROOT) {
  const f = join(root, 'terrain.version');
  return existsSync(f) ? readFileSync(f, 'utf8').trim() || null : null;
}

// Which tiles to ship: { dir, version } or null. An explicit dir must exist (a deploy never ships without its tiles by mistake).
export function resolveTerrain({ root = REPO_ROOT, dir = null, version = null } = {}) {
  if (dir) {
    dir = resolve(dir);
    if (!existsSync(dir)) throw new Error(`No terrain folder at ${dir}`);
    version ??= pinnedTerrainVersion(root);
    if (!version) throw new Error('--terrain needs --terrain-version or a terrain.version file');
  } else if (existsSync(join(root, 'terrain'))) {
    dir = join(root, 'terrain');
    version ??= 'local';
  } else return null;
  if (!VERSION_RE.test(version)) throw new Error(`Bad terrain version "${version}": letters, digits, '.', '_' and '-' only`);
  return { dir, version };
}

const skip = (src) => basename(src).startsWith('.'); // .DS_Store and other dotfiles

function listFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => join(d.parentPath, d.name));
}

export function build({ root = REPO_ROOT, out = join(root, 'dist'), version = gitVersion(root), terrain = resolveTerrain({ root }) } = {}) {
  if (!VERSION_RE.test(version)) throw new Error(`Bad version "${version}": letters, digits, '.', '_' and '-' only`);
  out = resolve(out);
  if (out === resolve(root)) throw new Error('--out must not be the repo root');

  let html = rewriteIndex(readFileSync(join(root, 'index.html'), 'utf8'), version);
  if (terrain) html = addTerrainMeta(html, terrain.version);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, version), { recursive: true });
  for (const dir of RUNTIME_DIRS) {
    cpSync(join(root, dir), join(out, version, dir), { recursive: true, filter: (src) => !skip(src) });
  }
  if (terrain) cpSync(terrain.dir, join(out, 'terrain', terrain.version), { recursive: true, filter: (src) => !skip(src) });
  writeFileSync(join(out, 'index.html'), html);
  writeFileSync(join(out, 'version.txt'), `${version}\n`);
  writeFileSync(join(out, '_headers'), headersFile(version, terrain?.version));

  const files = listFiles(out);
  const bytes = files.reduce((sum, f) => sum + statSync(f).size, 0);
  return { out, version, terrainVersion: terrain?.version ?? null, files: files.length, bytes };
}

export const formatBytes = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e3)} kB`);

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') opts.out = argv[++i];
    else if (argv[i] === '--version') opts.version = argv[++i];
    else if (argv[i] === '--terrain') opts.terrainDir = argv[++i];
    else if (argv[i] === '--terrain-version') opts.terrainVersion = argv[++i];
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  return opts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { terrainDir, terrainVersion, ...opts } = parseArgs(process.argv.slice(2));
    const r = build({ ...opts, terrain: resolveTerrain({ dir: terrainDir, version: terrainVersion }) });
    console.log(`Built ${r.out}: ${r.files} files, ${formatBytes(r.bytes)}, version ${r.version}, terrain ${r.terrainVersion ?? 'none'}`);
  } catch (err) {
    console.error(`Build failed: ${err.message}`);
    process.exit(1);
  }
}
