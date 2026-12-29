// Kleiner Server zum Testen am PC. Nur auf diesem Rechner erreichbar.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const wurzel = path.join(path.dirname(fileURLToPath(import.meta.url)), 'docs');
const port = +process.argv[2] || 8840;
const ART = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8'};
const server = http.createServer((a, r) => {
  const ende = (n, t) => { r.writeHead(n, {'content-type': 'text/plain; charset=utf-8'}); r.end(t); };
  if (a.method !== 'GET' && a.method !== 'HEAD') return ende(405, 'Nur GET');
  let p;
  try { p = decodeURIComponent(new URL(a.url, 'http://x').pathname); } catch { return ende(400, 'Kaputte Adresse'); }
  if (p.endsWith('/')) p += 'index.html';
  const datei = path.join(wurzel, p);
  if (p.includes('\0') || !datei.startsWith(wurzel + path.sep)) return ende(403, 'Nicht erlaubt');
  fs.stat(datei, (f, s) => {
    if (f || !s.isFile()) return ende(404, 'Nicht gefunden');
    r.writeHead(200, {'content-type': ART[path.extname(datei).toLowerCase()] || 'application/octet-stream', 'content-length': s.size, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff'});
    if (a.method === 'HEAD') return r.end();
    fs.createReadStream(datei).on('error', () => r.destroy()).pipe(r);
  });
});
server.on('error', f => { console.log(f.code === 'EADDRINUSE' ? `Läuft schon: http://localhost:${port}` : f.message); process.exit(f.code === 'EADDRINUSE' ? 0 : 1); });
server.listen(port, '127.0.0.1', () => console.log(`Rosin-Karte läuft: http://localhost:${port}\nDieses Fenster offen lassen. Beenden: Fenster schließen.`));
