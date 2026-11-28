// Tiny static file server (Node built-ins only), after MDN's "Node server without a framework".
// Usage: node tools/serve.mjs [port]   (default 8000)
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.argv[2] ?? process.env.PORT ?? 8000);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

const send = (res, code, body, type = 'text/plain; charset=utf-8') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
  res.end(body);
};

http
  .createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      // Resolve inside ROOT only; reject traversal and hidden/tooling paths.
      let file = normalize(join(ROOT, decodeURIComponent(pathname)));
      if (file !== ROOT && !file.startsWith(ROOT + sep)) return send(res, 403, 'Forbidden');
      const rel = file.slice(ROOT.length + 1);
      if (rel.split(sep).some((p) => p.startsWith('.')) || rel.startsWith(`tools${sep}source`)) {
        return send(res, 404, 'Not found');
      }
      if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, 'index.html');
      const body = await readFile(file);
      send(res, 200, body, MIME[extname(file).toLowerCase()] ?? 'application/octet-stream');
      console.log(`200 ${req.method} ${pathname}`);
    } catch (err) {
      const code = err.code === 'ENOENT' ? 404 : 500;
      console.log(`${code} ${req.method} ${req.url}`);
      send(res, code, code === 404 ? 'Not found' : 'Server error');
    }
  })
  .listen(PORT, () => console.log(`Serving ${ROOT} at http://localhost:${PORT}/`));
