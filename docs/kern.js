// Gemeinsamer Kern: Daten, Speicher, kleine Helfer. Alle anderen Module benutzen nur das hier.
export const STATUS = {
  open:    {name: 'Geöffnet',        farbe: '#188038', hell: '#e6f4ea'},
  renamed: {name: 'Neuer Betreiber', farbe: '#c26401', pin: '#f29900', hell: '#fef0e1'},
  closed:  {name: 'Geschlossen',     farbe: '#d93025', hell: '#fce8e6'},
  unknown: {name: 'Unklar',          farbe: '#5f6368', hell: '#f1f3f4'},
  raetsel: {name: 'Erst raten',      farbe: '#1a73e8', hell: '#e8f0fe'},
};
// Ein Ort: {id,name,neuerName,status,geprueft,zuSeit,ort,region,adresse,plz,lat,lng,ungefaehr,kueche,
//           staffel,folge,datum,url,test1,test2,testMax,testHinweis,zweitStatus,auch?,video?}  (auch: zweite Namen, video: {yt:[…],min} oder {joyn})
export const daten = {stand: '', quelle: '', lizenz: '', orte: [], nachId: new Map()};
export async function laden() {
  const r = await fetch('data/restaurants.json');
  if (!r.ok) throw new Error('Daten nicht geladen: ' + r.status);
  const j = await r.json();
  Object.assign(daten, {stand: j.stand, quelle: j.quelle, lizenz: j.lizenz, orte: j.restaurants});
  daten.nachId = new Map(j.restaurants.map(o => [o.id, o]));
  return daten;
}

// ---- Speicher (nur auf diesem Gerät) ----
const SCHLUESSEL = 'rosin-karte:v1';
const leer = () => ({
  modus: null,      // 'raetsel' = Status erst raten, 'offen' = alles zeigen, null = noch nicht gewählt
  tipps: {},        // id -> {tipp:'open'|'renamed'|'closed', richtig:bool, zeit:ms}
  besucht: {},      // id -> {datum:'2026-12-29', note:0-5, notiz:''}
  merken: {},       // id -> true
  route: [],        // ids in Fahr-Reihenfolge
  rekord: {punkte: 0, serie: 0, runden: 0},
  ton: true,
});
export const zustand = leer();
export function uebernehmen(roh) {           // geprüft einlesen, auch für die Sicherung
  const n = leer(), o = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  if (['raetsel', 'offen'].includes(roh?.modus)) n.modus = roh.modus;
  for (const [id, t] of Object.entries(o(roh?.tipps))) if (STATUS[t?.tipp]) n.tipps[id] = {tipp: t.tipp, richtig: !!t.richtig, zeit: +t.zeit || 0};
  for (const [id, b] of Object.entries(o(roh?.besucht))) n.besucht[id] = {datum: /^\d{4}-\d\d-\d\d$/.test(b?.datum) ? b.datum : heute(), note: Math.max(0, Math.min(5, Math.round(+b?.note || 0))), notiz: String(b?.notiz ?? '').slice(0, 2000)};
  for (const [id, m] of Object.entries(o(roh?.merken))) if (m) n.merken[id] = true;
  if (Array.isArray(roh?.route)) n.route = [...new Set(roh.route.map(String))];
  for (const k of ['punkte', 'serie', 'runden']) n.rekord[k] = Math.max(0, +roh?.rekord?.[k] || 0);
  n.ton = roh?.ton !== false;
  Object.assign(zustand, n);
}
try { uebernehmen(JSON.parse(localStorage.getItem(SCHLUESSEL) || '{}')); } catch { /* Speicher gesperrt oder kaputt: leer starten */ }
const hoerer = new Set();
export const beiAenderung = fn => (hoerer.add(fn), () => hoerer.delete(fn));
export function aendern(fn) {                // aendern(z => { z.merken[id] = true }) speichert und meldet
  fn(zustand);
  const text = JSON.stringify(zustand);
  self.ROSIN_APP?.sichere(text);             // nur in der iPhone-App: zweite Sicherung
  try { localStorage.setItem(SCHLUESSEL, text); } catch { aktionen.melde('Konnte nicht speichern. Ist der Speicher voll oder privater Modus an?'); }
  for (const h of [...hoerer]) h();
}

// ---- Aktionen, die app.js beim Start einhängt ----
export const aktionen = {
  oeffneOrt: id => {},        // Karte zeigen, hinfliegen, Info-Blatt öffnen
  zeigeAnsicht: name => {},   // 'karte' | 'raetsel' | 'meine' | 'statistik'
  melde: text => {},          // kurze Einblendung unten
};

// ---- Helfer ----
export function el(tag, eig = {}, ...kinder) { // el('button',{class:'x',onclick:f},'Text') – Text wird nie als HTML gelesen
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(eig)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b);
    else if (k === 'html') e.innerHTML = v;   // NUR für feste SVG-Symbole aus dem Quelltext
    else if (k in e && !['list', 'form'].includes(k) && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kinder.flat(9).filter(x => x != null && x !== false));
  return e;
}
export const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const datum = s => { const [j, m, t] = s.split('-'); return `${+t}.${+m}.${j}`; };
export const zahl = (n, stellen = 0) => n.toLocaleString('de-DE', {maximumFractionDigits: stellen, minimumFractionDigits: stellen});
export const km = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
export const kmText = d => d < 1 ? `${Math.round(d * 100) * 10} m` : `${zahl(d, d < 10 ? 1 : 0)} km`;
export const adresse = o => [o.adresse, [o.plz, o.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
// Im Rätsel immer nur EIN Name: Wer „Beef Factory“ sucht, sieht genau diesen. Zwei Namen würden den neuen Betreiber verraten.
export const gesucht = {name: null};
export const anzeigeName = o => (sichtbar(o) === 'raetsel' && gesucht.name?.(o)) || o.name;
export const heutigerName = o => sichtbar(o) === 'raetsel' ? anzeigeName(o) : (o.status === 'closed' ? '' : o.neuerName) || o.name;
// Status, den man gerade sehen darf: im Rätsel-Modus 'raetsel', solange nicht getippt wurde
export const sichtbar = o => zustand.modus !== 'offen' && !zustand.tipps[o.id] && o.status !== 'unknown' ? 'raetsel' : o.status;
export const laeuft = o => o.status === 'open' || o.status === 'renamed';
export const mapsSuche = o => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(o.ungefaehr && !o.adresse ? `${heutigerName(o)} ${o.ort}` : `${heutigerName(o)}, ${adresse(o)}`);
export const mapsRoute = o => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(o.adresse ? `${heutigerName(o)}, ${adresse(o)}` : `${o.lat},${o.lng}`);
