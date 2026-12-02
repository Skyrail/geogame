// Tiny static file server (Node built-ins only), after MDN's "Node server without a framework".
// Usage: node tools/serve.mjs [port] [--root <dir>] [--base <path>]
//   port   default 8000
//   --root the folder to serve (default: the repo root); e.g. --root dist
//   --base the URL path the site lives under (default /); e.g. --base /geogame/ to act like GitHub Pages.
//          Requests outside it get 404, and the bare base without its slash redirects to it.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

// '/geogame' or 'geogame/' → '/geogame/'; '' or '/' → '/'.
export function normalizeBase(base = '/') {
  const trimmed = base.replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}/` : '/';
}

// Pure: maps a request path to what to do. Returns { status: 200, file } (file may be a folder: the caller
// serves its index.html), { status: 301, location }, or { status: 403 | 404 }.
export function resolveRequest(pathname, { root, base = '/' }) {
  base = normalizeBase(base);
  if (base !== '/' && pathname === base.slice(0, -1)) return { status: 301, location: base };
  if (!pathname.startsWith(base)) return { status: 404 };
  let rest;
  try { rest = decodeURIComponent(pathname.slice(base.length)); } catch { return { status: 404 }; }
  if (rest.includes('\0')) return { status: 404 };
  const file = normalize(join(root, rest));
  if (file !== root && !file.startsWith(root + sep)) return { status: 403 };
  // No hidden files (.git, .env…) and no raw map sources.
  const rel = file.slice(root.length + 1);
  if (rel.split(sep).some((p) => p.startsWith('.')) || rel.startsWith(`tools${sep}source`)) return { status: 404 };
  return { status: 200, file };
}

export function parseArgs(argv) {
  const opts = { port: Number(process.env.PORT ?? 8000), root: REPO_ROOT, base: '/' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root') opts.root = resolve(argv[++i]);
    else if (a === '--base') opts.base = normalizeBase(argv[++i]);
    else if (/^\d+$/.test(a)) opts.port = Number(a);
    else throw new Error(`Unknown argument: ${a}`);
  }
  return opts;
}

// The Cache-Control for a request path. Everything is revalidated on every load (so an edit shows at once), except the terrain tiles
// (terrain/<set>/<z>/<x>/<y>.webp, also inside a build's versioned folder): there are thousands, they are never edited in place, and
// without this the browser asked the server about every one again each time the layer re-showed it. They are cached for a year.
// After rebuilding the tiles, hard-refresh (or turn on "Disable cache" in the dev tools) to see the new ones. meta.json stays revalidated.
export const TILE_CACHE = 'public, max-age=31536000, immutable';
export const cacheControlFor = (pathname) => (/\/terrain\/[^/]+\/\d+\/\d+\/\d+\.webp$/.test(pathname) ? TILE_CACHE : 'no-cache');

export function startServer({ port, root, base }) {
  root = normalize(root).replace(/[\\/]+$/, '');
  const send = (res, code, body, headers = {}) => {
    res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache', ...headers });
    res.end(body);
  };
  return http
    .createServer(async (req, res) => {
      const { pathname, search } = new URL(req.url, 'http://localhost');
      try {
        const r = resolveRequest(pathname, { root, base });
        if (r.status === 301) return send(res, 301, 'Moved', { Location: r.location + search });
        if (r.status !== 200) {
          console.log(`${r.status} ${req.method} ${pathname}`);
          return send(res, r.status, r.status === 403 ? 'Forbidden' : 'Not found');
        }
        let file = r.file;
        if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, 'index.html');
        const body = await readFile(file);
        send(res, 200, body, { 'Content-Type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': cacheControlFor(pathname) });
        console.log(`200 ${req.method} ${pathname}`);
      } catch (err) {
        const code = err.code === 'ENOENT' || err.code === 'ENOTDIR' ? 404 : 500;
        console.log(`${code} ${req.method} ${req.url}`);
        send(res, code, code === 404 ? 'Not found' : 'Server error');
      }
    })
    .listen(port, () => console.log(`Serving ${root} at http://localhost:${port}${base}`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer(parseArgs(process.argv.slice(2)));
}
