// Schreibt docs/version.json: daran erkennt die iPhone-App, ob es eine neue Fassung gibt.
// Aufruf vor dem Hochladen: node werkzeug/version.mjs
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import {fileURLToPath} from 'node:url';
const docs = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs'), ziel = path.join(docs, 'version.json');
const weg = new Set(['version.json', '.nojekyll', 'sw.js', 'manifest.webmanifest']);
const dateien = {};
for (const f of fs.readdirSync(docs, {recursive: true}).map(f => f.replaceAll('\\', '/')).sort())
  if (!weg.has(f) && fs.statSync(path.join(docs, f)).isFile()) dateien[f] = crypto.createHash('sha256').update(fs.readFileSync(path.join(docs, f))).digest('hex');
const alt = fs.existsSync(ziel) ? JSON.parse(fs.readFileSync(ziel, 'utf8')) : {version: 0};
if (JSON.stringify(alt.dateien) === JSON.stringify(dateien)) console.log('Nichts Neues, bleibt bei', alt.version);
else {
  const d = new Date(), z = n => String(n).padStart(2, '0');
  const version = Math.max(alt.version + 1, +`${d.getFullYear() % 100}${z(d.getMonth() + 1)}${z(d.getDate())}${z(d.getHours())}${z(d.getMinutes())}`);
  fs.writeFileSync(ziel, JSON.stringify({version, bruecke: 1, dateien}, null, 1) + '\n');
  console.log('Neue Fassung', version, 'mit', Object.keys(dateien).length, 'Dateien');
}
