import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, 'dist');
const port = Number(process.env.PORT) || 8080;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let reqPath = '/';
  try {
    reqPath = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const normalized = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  let target = path.join(distDir, normalized === '/' ? 'index.html' : normalized);

  if (!target.startsWith(distDir)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  const existsAsFile = fs.existsSync(target) && fs.statSync(target).isFile();
  if (!existsAsFile) {
    if (path.extname(normalized)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    target = path.join(distDir, 'index.html');
  }

  const ext = path.extname(target).toLowerCase();
  const baseName = path.basename(target);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const isEntry = baseName === 'sw.js' || baseName === 'index.html' || baseName === 'manifest.json';
  const cacheControl = isEntry
    ? 'no-store, no-cache, must-revalidate, proxy-revalidate'
    : target.includes(`${path.sep}assets${path.sep}`)
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=3600';

  const headers = {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff',
    ...(isEntry ? { Pragma: 'no-cache', Expires: '0' } : {}),
  };

  res.writeHead(200, headers);

  if (method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(target).pipe(res);
});

server.listen(port, '0.0.0.0', () => {
  console.log(`AXIS Execution OS serving dist/ on http://0.0.0.0:${port}`);
});
