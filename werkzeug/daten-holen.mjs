// Holt die Restaurantdaten vom Rosin Archiv (CC BY 4.0) und baut docs/data/restaurants.json.
// Aufruf: node werkzeug/daten-holen.mjs [cache-ordner] [--frisch]
// Einzelseiten kommen aus dem Cache, wenn sie schon da sind; --frisch holt alle neu (1 Seite pro Sekunde, ca. 4 Minuten).
import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const hier = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), frisch = args.includes('--frisch');
const cache = args.find(a => !a.startsWith('--')) || path.join(hier, 'cache');
const ziel = path.join(hier, '../docs/data/restaurants.json');
const QUELLE = 'https://rosin.mutebefehl.de';
fs.mkdirSync(cache, {recursive: true}); fs.mkdirSync(path.dirname(ziel), {recursive: true});
const warte = ms => new Promise(r => setTimeout(r, ms));
const hole = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status + ' ' + u); return r.text(); };
const fehler = t => { throw new Error('Prüfung: ' + t); };

const roh = JSON.parse(await hole(QUELLE + '/restaurants.json'));
if (!/CC BY 4\.0/.test(roh.lizenz)) fehler('Lizenz hat sich geändert: ' + roh.lizenz);
const zweit = fs.existsSync(path.join(hier, 'zweitquelle.json')) ? JSON.parse(fs.readFileSync(path.join(hier, 'zweitquelle.json'), 'utf8')).abweichungen : {};
const weitere = JSON.parse(fs.readFileSync(path.join(hier, 'weitere-namen.json'), 'utf8'));   // zweite Namen, z. B. „Beef Factory“
const folgen = JSON.parse(fs.readFileSync(path.join(hier, 'folgen.json'), 'utf8'));            // YouTube-Folgen

// Punkte vom Testessen: "22/50 → 42/50", "3/5 Sterne → 4,5/5 Sterne", "32/50 (abgebrochen)", "33/50"
const EINS = String.raw`(\d+(?:,\d)?)\/(\d+)(?: Sterne)?`;
const MUSTER = new RegExp(`^${EINS}(?: → ${EINS})?(?: \\((abgebrochen)\\))?$`);
const n = s => s == null ? null : +s.replace(',', '.');
function punkte(id, t) {
  const leer = {test1: null, test2: null, testMax: null, testHinweis: null};
  const steck = (t.match(/Steckbrief.*?Region/) || [''])[0];
  if (!steck) fehler('Seite ohne Steckbrief: ' + id);
  const p = steck.match(/ Testessen (.+?) Region$/)?.[1];
  if (!p) {
    const s = t.match(/zweiten Testessen stieg die Bewertung von (\d+) auf (\d+) von (\d+) Punkten/);
    return s ? {test1: +s[1], test2: +s[2], testMax: +s[3], testHinweis: null} : leer;
  }
  const m = p.match(MUSTER) || fehler(`unbekanntes Punkte-Muster bei ${id}: ${p}`);
  const [, a, maxA, b, maxB, ab] = m;
  const e = {test1: n(a), test2: n(b), testMax: +(maxB || maxA), testHinweis: ab || (b ? null : 'nur ein Testessen bekannt')};
  if (maxB && maxA !== maxB) { e.test1Max = +maxA; e.testHinweis = `1. Testessen: ${a} von ${maxA}`; }
  if (e.test1 > (e.test1Max || e.testMax) || (e.test2 ?? 0) > e.testMax) fehler('mehr Punkte als möglich: ' + id);
  return e;
}
const text = h => h.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const aus = [], ids = new Set();
for (const r of roh.restaurants) {
  if (!r.url.startsWith(QUELLE + '/restaurant/')) fehler('fremde Adresse: ' + r.url);
  const id = r.url.split('/').filter(Boolean).pop();
  if (!/^[a-z0-9-]+$/.test(id) || ids.has(id)) fehler('Kennung ungültig oder doppelt: ' + id);
  ids.add(id);
  if (!['open', 'closed', 'renamed', 'unknown'].includes(r.status)) fehler('unbekannter Status: ' + r.status);
  if (!(r.lat > 34 && r.lat < 60 && r.lng > -12 && r.lng < 30)) fehler('Koordinaten außerhalb Europas: ' + id);
  for (const f of ['statusGeprueft', 'ausgestrahlt']) if (!/^\d{4}-\d\d-\d\d$/.test(r[f])) fehler(`${f} fehlt: ${id}`);
  const datei = path.join(cache, id + '.html');
  if (frisch || !fs.existsSync(datei)) { fs.writeFileSync(datei, await hole(r.url)); await warte(1000); }
  const z = zweit[id];
  aus.push({
    id, name: r.name, neuerName: r.neuerName, status: r.status, geprueft: r.statusGeprueft, zuSeit: r.geschlossenSeit,
    ort: r.ort, region: r.region, adresse: r.adresse, plz: r.plz, lat: r.lat, lng: r.lng, ungefaehr: !!r.ungefaehr, kueche: r.kueche,
    staffel: r.staffel, folge: r.folge, datum: r.ausgestrahlt, url: r.url,
    ...punkte(id, text(fs.readFileSync(datei, 'utf8'))),
    zweitStatus: z && z !== r.status ? z : null,
    ...(weitere[id] && {auch: weitere[id]}), ...(folgen[id] && {video: folgen[id]}),
  });
}
for (const id of [...Object.keys(weitere), ...Object.keys(folgen)]) if (id !== '_hinweis' && !ids.has(id)) fehler('Zusatzliste kennt ein fremdes Lokal: ' + id);
if (aus.length < 172) fehler('zu wenige Einträge: ' + aus.length);
fs.writeFileSync(ziel, `{"stand":${JSON.stringify(roh.stand)},"quelle":"${QUELLE}","lizenz":${JSON.stringify(roh.lizenz)},"restaurants":[\n${aus.map(o => JSON.stringify(o)).join(',\n')}\n]}\n`);
const zaehle = f => aus.reduce((c, o) => (c[f(o)] = (c[f(o)] || 0) + 1, c), {});
console.log(aus.length, 'Restaurants', zaehle(o => o.status), '| Punkte:', aus.filter(o => o.test1 != null).length, zaehle(o => o.testMax), '| abweichende Zweitquelle:', aus.filter(o => o.zweitStatus).length);
