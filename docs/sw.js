// Rosin-Karte: App startet ohne Netz, Updates kommen von selbst an.
// Bei größeren Änderungen VERSION erhöhen, dann wird der alte App-Speicher aufgeräumt.
const VERSION = 1;
const APP = 'rosin-karte-app-' + VERSION;
const KACHELN = 'rosin-karte-kacheln-1';
const KACHEL_GRENZE = 400;
const WARTEZEIT = 2500;                       // so lange aufs Netz warten, dann Speicher
const KARTE = 'https://tiles.openfreemap.org';
const DATEIEN = [
  './', 'index.html', 'basis.css', 'style.css', 'raetsel.css', 'meine.css',
  'app.js', 'karte.js', 'medien.js', 'kern.js', 'raetsel.js', 'meine.js', 'statistik.js', 'route.js',
  'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'data/restaurants.json', 'manifest.webmanifest',
  'icons/symbol-180.png', 'icons/symbol-192.png', 'icons/symbol-512.png', 'icons/symbol-maskable-512.png', 'icons/favicon-32.png', 'icons/symbol.svg',
];
const EIGEN = new URL('./', self.location).href;

self.addEventListener('install', e => {
  self.skipWaiting();
  // Einzeln speichern: fehlt eine Datei, klappt der Rest trotzdem
  e.waitUntil(caches.open(APP).then(c => Promise.allSettled(DATEIEN.map(async d => {
    const r = await fetch(d, {cache: 'no-cache'});
    if (r.ok) await c.put(new URL(d, EIGEN).href, r);
  }))));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('rosin-karte-') && k !== APP && k !== KACHELN) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const a = e.request, u = new URL(a.url);
  if (a.method !== 'GET' || a.headers.has('range')) return;
  if (u.href.startsWith(EIGEN)) e.respondWith(netzZuerst(e, a, u));
  else if (u.origin === KARTE) e.respondWith(speicherZuerst(e, a));
  // alles andere geht unverändert ins Netz und wird nie gespeichert
});

async function netzZuerst(e, a, u) {
  const schluessel = u.origin + u.pathname;   // ?v=… und Ähnliches zählt nicht
  const c = await caches.open(APP);
  const netz = fetch(a.mode === 'navigate' ? a.url : a, {cache: 'no-cache'}).then(async r => {
    if (r.ok && !r.redirected) await c.put(schluessel, r.clone()).catch(() => {});
    return r;
  });
  e.waitUntil(netz.catch(() => {}));          // langsame Antwort trotzdem noch für nächstes Mal speichern
  const alt = async () => await c.match(schluessel) || (a.mode === 'navigate' ? await c.match(EIGEN) || await c.match(EIGEN + 'index.html') : undefined);
  let uhr;
  try {
    const r = await Promise.race([netz, new Promise(f => { uhr = setTimeout(f, WARTEZEIT); })]);
    if (r && (r.ok || r.status === 304)) return r;
    return await alt() || r || await netz;    // zu langsam oder Fehlerseite: Speicher, sonst weiter warten
  } catch (fehler) {
    const r = await alt();
    if (r) return r;
    throw fehler;
  } finally { clearTimeout(uhr); }
}

// Kacheln, Schrift und Kartenstil: sofort aus dem Speicher. Der Kartenstil (ohne feste Version) wird nebenbei erneuert.
async function speicherZuerst(e, a) {
  const c = await caches.open(KACHELN);
  const da = await c.match(a.url);
  const holen = async () => {
    const r = await fetch(a);
    if (r.ok) e.waitUntil(c.put(a.url, r.clone()).then(() => aufraeumen(c)).catch(() => {}));
    return r;
  };
  if (!da) return holen();
  if (/\/styles\/|\/planet$/.test(a.url)) e.waitUntil(holen().catch(() => {}));
  return da;
}

let raeumt = false;
async function aufraeumen(c) {
  if (raeumt) return;
  raeumt = true;
  try {
    const alle = await c.keys();              // älteste zuerst; Kartenstil und Schrift bleiben
    const kacheln = alle.filter(k => /\/\d+\/\d+\/\d+\.\w+$/.test(k.url));
    if (kacheln.length > KACHEL_GRENZE) for (const k of kacheln.slice(0, kacheln.length - KACHEL_GRENZE + 40)) await c.delete(k);
  } finally { raeumt = false; }
}
